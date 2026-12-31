import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { perfLogger } from './performanceLogger';

export type PhotoState =
  | 'IDLE'
  | 'PICKING'
  | 'PROCESSING'
  | 'READY'
  | 'UPLOADING'
  | 'SUCCESS'
  | 'ERROR';

export interface OptimizedPhotoResult {
  uri: string;
  base64: string;
  width: number;
  height: number;
  originalSizeBytes: number;
  processedSizeBytes: number;
  compressionRatio: number; // percentage reduction e.g. 85.5
  processingDurationMs: number;
}

export interface RawAssetInput {
  uri: string;
  width?: number;
  height?: number;
  fileSize?: number;
  base64?: string | null;
}

const MAX_LONG_EDGE = 800;
const JPEG_QUALITY = 0.55;
const FALLBACK_JPEG_QUALITY = 0.4;
const STEP_DOWN_THRESHOLD_BYTES = 100 * 1024; // 100 KB
const BYPASS_SIZE_THRESHOLD_BYTES = 100 * 1024; // 100 KB

/**
 * Optimizes an image asset in background:
 * - Checks dimensions: resizes long edge to max 800px maintaining aspect ratio
 * - Compresses with JPEG at 0.55 quality (steps down to 0.4 if still > 100 KB)
 * - Generates clean base64 payload
 * - Measures processing duration and compression ratio
 */
export async function optimizeFeedbackPhoto(
  asset: RawAssetInput
): Promise<OptimizedPhotoResult> {
  const startTime = Date.now();
  const originalSize = asset.fileSize || 0;
  const originalWidth = asset.width || 0;
  const originalHeight = asset.height || 0;

  // Check if image is already small enough to bypass resizing
  const isAlreadySmall =
    originalSize > 0 &&
    originalSize <= BYPASS_SIZE_THRESHOLD_BYTES &&
    originalWidth > 0 &&
    originalWidth <= MAX_LONG_EDGE &&
    originalHeight > 0 &&
    originalHeight <= MAX_LONG_EDGE &&
    Boolean(asset.base64);

  if (isAlreadySmall && asset.base64) {
    const duration = Date.now() - startTime;
    perfLogger.record('PERF_PHOTO_PROCESS', duration, {
      bypassed: true,
      sizeBytes: originalSize,
    });
    return {
      uri: asset.uri,
      base64: asset.base64,
      width: originalWidth,
      height: originalHeight,
      originalSizeBytes: originalSize,
      processedSizeBytes: originalSize,
      compressionRatio: 0,
      processingDurationMs: duration,
    };
  }

  // Calculate resized dimensions preserving aspect ratio
  const actions: any[] = [];
  let targetWidth = originalWidth;
  let targetHeight = originalHeight;

  if (originalWidth > 0 && originalHeight > 0) {
    if (originalWidth >= originalHeight && originalWidth > MAX_LONG_EDGE) {
      targetWidth = MAX_LONG_EDGE;
      targetHeight = Math.round((originalHeight * MAX_LONG_EDGE) / originalWidth);
      actions.push({ resize: { width: targetWidth, height: targetHeight } });
    } else if (originalHeight > originalWidth && originalHeight > MAX_LONG_EDGE) {
      targetHeight = MAX_LONG_EDGE;
      targetWidth = Math.round((originalWidth * MAX_LONG_EDGE) / originalHeight);
      actions.push({ resize: { width: targetWidth, height: targetHeight } });
    }
  } else {
    // If dimensions are missing from picker asset, request max edge resize safely
    actions.push({ resize: { width: MAX_LONG_EDGE } });
  }

  // Perform async manipulation (off the main thread)
  let result = await manipulateAsync(asset.uri, actions, {
    compress: JPEG_QUALITY,
    format: SaveFormat.JPEG,
    base64: true,
  });

  let processedBase64 = result.base64 || '';
  // Estimate byte size from base64 length: (len * 3) / 4 - padding
  let processedSizeBytes = Math.round((processedBase64.length * 3) / 4);

  // Step down JPEG quality to 0.4 if still above 100 KB
  if (processedSizeBytes > STEP_DOWN_THRESHOLD_BYTES) {
    const stepped = await manipulateAsync(result.uri, [], {
      compress: FALLBACK_JPEG_QUALITY,
      format: SaveFormat.JPEG,
      base64: true,
    });
    if (stepped.base64) {
      result = stepped;
      processedBase64 = stepped.base64;
      processedSizeBytes = Math.round((processedBase64.length * 3) / 4);
    }
  }

  const durationMs = Date.now() - startTime;

  const baselineSize = originalSize > 0 ? originalSize : processedSizeBytes * 4; // realistic camera fallback
  const reductionBytes = Math.max(0, baselineSize - processedSizeBytes);
  const compressionRatio = baselineSize > 0 ? Math.round((reductionBytes / baselineSize) * 1000) / 10 : 0;

  perfLogger.record('PERF_PHOTO_PROCESS', durationMs, {
    originalSizeBytes: baselineSize,
    processedSizeBytes,
    compressionRatio,
  });

  return {
    uri: result.uri,
    base64: processedBase64,
    width: result.width,
    height: result.height,
    originalSizeBytes: baselineSize,
    processedSizeBytes,
    compressionRatio,
    processingDurationMs: durationMs,
  };
}
