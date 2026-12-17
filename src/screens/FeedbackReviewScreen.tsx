import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
  TextInput,
  RefreshControl,
  Platform,
  Alert,
  InteractionManager,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { GlassBackground } from '../components/GlassBackground';
import { GlassBottomNav } from '../components/GlassBottomNav';
import { GlassCard } from '../components/GlassCard';
import { GoldButton } from '../components/GoldButton';
import {
  LiquidReactionDock,
  LiquidSegmentedTabs,
  LiquidStarRating,
} from '../components/liquid';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { safeHaptics } from '../utils/haptics';
import {
  resolvePhotoUrl,
  validateFeedbackResponse,
  FeedbackItem,
  ComplaintStatus,
} from '../utils/countUtils';

interface FeedbackReviewCardProps {
  item: FeedbackItem;
  apiUrl: string;
  isPhotoFailed: boolean;
  statusBadge: { bg: string; border: string; color: string; icon: string; label: string };
  colors: ReturnType<typeof useTheme>['colors'];
  isDark: boolean;
  onPhotoError: (id: string | number) => void;
  onPressPhoto: (photo: {
    url: string;
    studentName: string;
    rollNumber: string;
    mealType: string;
    rating: number;
    comment: string;
    createdAt: string;
  }) => void;
  onPressAction: (item: FeedbackItem) => void;
}

const FeedbackReviewCard = React.memo<FeedbackReviewCardProps>(
  ({
    item,
    apiUrl,
    isPhotoFailed,
    statusBadge,
    colors,
    isDark,
    onPhotoError,
    onPressPhoto,
    onPressAction,
  }) => {
    const resolvedUrl = resolvePhotoUrl(item.photo_url, apiUrl);
    const mealBadgeColor =
      item.meal_type === 'breakfast'
        ? '#D94514'
        : item.meal_type === 'lunch'
        ? '#15803D'
        : item.meal_type === 'snacks'
        ? '#C2410C'
        : item.meal_type === 'dinner'
        ? '#0369A1'
        : '#5C5855';

    const formattedDate = (() => {
      try {
        const d = new Date(item.created_at);
        if (isNaN(d.getTime())) return item.created_at || 'Recent';
        return d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        return item.created_at || 'Recent';
      }
    })();

    const formattedResolvedDate = (() => {
      if (!item.resolved_at) return '';
      try {
        const d = new Date(item.resolved_at);
        if (isNaN(d.getTime())) return item.resolved_at;
        return d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
      } catch {
        return item.resolved_at;
      }
    })();

    const supervisorAttribution =
      typeof item.resolved_by === 'object' && item.resolved_by?.name
        ? item.resolved_by.name
        : typeof item.resolved_by === 'string' && item.resolved_by
        ? item.resolved_by
        : 'Mess Supervisor';

    return (
      <GlassCard style={styles.reviewCard}>
        {/* Card Header: Student Info + Status Badge */}
        <View style={styles.reviewHeader}>
          <View style={styles.studentInfoWrap}>
            <View style={styles.nameRow}>
              <Text style={[styles.studentName, { color: colors.textPrimary }]} numberOfLines={1}>
                {item.name}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: 'transparent',
                    borderWidth: 0,
                  },
                ]}
              >
                <Text style={[styles.statusBadgeText, { color: statusBadge.color }]}>
                  {statusBadge.icon} {statusBadge.label}
                </Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <View
                style={[
                  styles.rollBadge,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.10)'
                      : 'rgba(232, 83, 30, 0.10)',
                  },
                ]}
              >
                <Text style={[styles.rollText, { color: isDark ? '#FFFFFF' : '#D94514' }]}>
                  {item.roll_number}
                </Text>
              </View>
              <View style={[styles.mealBadge, { borderWidth: 0, backgroundColor: 'transparent' }]}>
                <Text style={[styles.mealBadgeText, { color: mealBadgeColor }]}>
                  {item.meal_type.toUpperCase()}
                </Text>
              </View>
              {item.department ? (
                <Text style={[styles.metaDimText, { color: colors.textMuted }]}>{item.department}</Text>
              ) : null}
              {item.hostel_block ? (
                <Text style={[styles.metaDimText, { color: colors.textMuted }]}>Blk {item.hostel_block}</Text>
              ) : null}
            </View>
          </View>
        </View>

        {/* Rating Stars & Timestamp */}
        <View style={styles.ratingAndDateRow}>
          <View style={styles.starsBox}>
            <Text style={styles.starsText}>
              {'★'.repeat(item.rating)}
              {'☆'.repeat(5 - item.rating)}
            </Text>
            <Text style={[styles.ratingFraction, { color: colors.textMuted }]}>{item.rating}/5</Text>
          </View>
          <Text style={[styles.dateText, { color: colors.textMuted }]}>{formattedDate}</Text>
        </View>

        {/* Complaint Comments */}
        {item.comments ? (
          <Text style={[styles.commentText, { color: colors.textPrimary }]}>"{item.comments}"</Text>
        ) : (
          <Text style={[styles.noCommentText, { color: colors.textMuted }]}>No written comment provided</Text>
        )}

        {/* Photo Evidence Thumbnail */}
        {resolvedUrl && !isPhotoFailed ? (
          <View style={styles.photoContainer}>
            <TouchableOpacity
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`View photo evidence from ${item.name}`}
              onPress={() => {
                safeHaptics.impactLight();
                onPressPhoto({
                  url: resolvedUrl,
                  studentName: item.name,
                  rollNumber: item.roll_number,
                  mealType: item.meal_type,
                  rating: item.rating,
                  comment: item.comments || '',
                  createdAt: formattedDate,
                });
              }}
              style={styles.photoTouch}
            >
              <Image
                source={{ uri: resolvedUrl }}
                style={styles.thumbnail}
                resizeMode="cover"
                onError={() => onPhotoError(item.id)}
              />
              <View style={styles.photoBadge}>
                <Text style={styles.photoBadgeText}>🔍 View Photo Evidence</Text>
              </View>
            </TouchableOpacity>
          </View>
        ) : resolvedUrl && isPhotoFailed ? (
          <View style={styles.photoErrorRow}>
            <Text style={[styles.photoErrorText, { color: colors.textMuted }]}>🖼️ Photo unavailable on server</Text>
          </View>
        ) : null}

        {/* Resolution Remark Container if remark exists */}
        {item.resolution_remark ? (
          <View
            style={[
              styles.resolutionBox,
              {
                backgroundColor: colors.inputBg,
                borderColor:
                  item.status === 'REJECTED'
                    ? 'rgba(239, 68, 68, 0.4)'
                    : 'rgba(16, 185, 129, 0.4)',
              },
            ]}
          >
            <View style={styles.resolutionHeaderRow}>
              <Text
                style={[
                  styles.resolutionTitle,
                  {
                    color: item.status === 'REJECTED' ? '#D13B1C' : '#15803D',
                  },
                ]}
              >
                {item.status === 'REJECTED'
                  ? '🚫 Supervisor Rejection Reason'
                  : '📋 Supervisor Resolution Remark'}
              </Text>
              {formattedResolvedDate ? (
                <Text style={[styles.resolutionDateText, { color: colors.textMuted }]}>
                  {formattedResolvedDate}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.resolutionRemarkText, { color: colors.textPrimary }]}>
              {item.resolution_remark}
            </Text>
            <Text style={[styles.resolutionByText, { color: colors.textMuted }]}>
              Logged by {supervisorAttribution}
            </Text>
          </View>
        ) : null}

        {/* Action Button: Update / Resolve Complaint */}
        <GoldButton
          title={
            item.status === 'PENDING'
              ? '⚡ Investigate or Resolve'
              : item.status === 'IN_PROGRESS'
              ? '✅ Complete Resolution'
              : '🔄 Update Resolution / Reopen'
          }
          onPress={() => onPressAction(item)}
          variant={item.status === 'PENDING' ? 'primary' : 'secondary'}
          style={{ minHeight: 48 }}
        />
      </GlassCard>
    );
  },
);

interface Props {
  navigation?: any;
}

interface ActionModalState {
  visible: boolean;
  item: FeedbackItem | null;
  targetStatus: ComplaintStatus;
  remark: string;
  isSubmitting: boolean;
  error: string | null;
}

export const FeedbackReviewScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, token, isSupervisor } = useAuth();
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [counts, setCounts] = useState<{
    TOTAL: number;
    PENDING: number;
    IN_PROGRESS: number;
    RESOLVED: number;
    REJECTED: number;
  }>({ TOTAL: 0, PENDING: 0, IN_PROGRESS: 0, RESOLVED: 0, REJECTED: 0 });

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [photoErrorMap, setPhotoErrorMap] = useState<Record<string, boolean>>({});
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'pending' | 'in_progress' | 'resolved' | 'rejected' | 'photos'
  >('all');
  const [minStarFilter, setMinStarFilter] = useState<number>(0);
  const [supervisorTriageSentiment, setSupervisorTriageSentiment] = useState<string | null>(null);

  // Photo viewer modal state
  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    studentName: string;
    rollNumber: string;
    mealType: string;
    rating: number;
    comment?: string;
    createdAt?: string;
  } | null>(null);

  // Status update action modal state
  const [actionModal, setActionModal] = useState<ActionModalState>({
    visible: false,
    item: null,
    targetStatus: 'IN_PROGRESS',
    remark: '',
    isSubmitting: false,
    error: null,
  });

  const reqIdRef = useRef<number>(0);

  const computeLocalCounts = (items: FeedbackItem[]) => {
    return {
      TOTAL: items.length,
      PENDING: items.filter((i) => i.status === 'PENDING').length,
      IN_PROGRESS: items.filter((i) => i.status === 'IN_PROGRESS').length,
      RESOLVED: items.filter((i) => i.status === 'RESOLVED').length,
      REJECTED: items.filter((i) => i.status === 'REJECTED').length,
    };
  };

  const fetchFeedback = async (silent = false) => {
    if (!silent) setLoading(true);
    const reqId = ++reqIdRef.current;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    try {
      const [feedbackRes, countsRes] = await Promise.all([
        axios.get(`${apiUrl}/feedback`, { headers, timeout: 12000 }),
        axios.get(`${apiUrl}/feedback/counts`, { headers, timeout: 12000 }).catch(() => null),
      ]);

      if (reqId === reqIdRef.current) {
        const val = validateFeedbackResponse(feedbackRes.data);
        if (val.isValid) {
          setFeedbackList(val.items);
          setError(null);

          if (countsRes?.data?.counts) {
            setCounts(countsRes.data.counts);
          } else {
            setCounts(computeLocalCounts(val.items));
          }
        } else {
          setError(val.error || 'Malformed feedback response');
        }
      }
    } catch (err: any) {
      if (reqId === reqIdRef.current) {
        setError(
          err?.response?.data?.error || 'Unable to load student feedback. Check server connection.'
        );
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    const task = InteractionManager.runAfterInteractions(() => {
      fetchFeedback();
    });
    return () => task.cancel();
  }, [apiUrl, token]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    safeHaptics.impactLight();
    fetchFeedback(true);
  }, [apiUrl, token]);

  const filteredList = useMemo(
    () =>
      feedbackList.filter((item) => {
        if (minStarFilter > 0 && item.rating < minStarFilter) return false;
        if (activeFilter === 'pending') return item.status === 'PENDING';
        if (activeFilter === 'in_progress') return item.status === 'IN_PROGRESS';
        if (activeFilter === 'resolved') return item.status === 'RESOLVED';
        if (activeFilter === 'rejected') return item.status === 'REJECTED';
        if (activeFilter === 'photos') return Boolean(item.photo_url) && !photoErrorMap[item.id];
        return true;
      }),
    [feedbackList, minStarFilter, activeFilter, photoErrorMap]
  );

  const keyExtractor = useCallback((item: any) => String(item.id), []);

  const averageRating =
    feedbackList.length > 0
      ? (feedbackList.reduce((acc, curr) => acc + curr.rating, 0) / feedbackList.length).toFixed(1)
      : '—';

  const photoCount = feedbackList.filter((f) => Boolean(f.photo_url) && !photoErrorMap[f.id]).length;

  const openActionModal = useCallback((item: FeedbackItem) => {
    safeHaptics.impactMedium();
    const defaultTarget: ComplaintStatus =
      item.status === 'PENDING'
        ? 'IN_PROGRESS'
        : item.status === 'IN_PROGRESS'
        ? 'RESOLVED'
        : 'IN_PROGRESS';

    setActionModal({
      visible: true,
      item,
      targetStatus: defaultTarget,
      remark: item.resolution_remark || '',
      isSubmitting: false,
      error: null,
    });
  }, []);

  const handlePhotoError = useCallback((id: string | number) => {
    setPhotoErrorMap((prev) => ({ ...prev, [id]: true }));
  }, []);

  const handlePressPhoto = useCallback(
    (photo: {
      url: string;
      studentName: string;
      rollNumber: string;
      mealType: string;
      rating: number;
      comment: string;
      createdAt: string;
    }) => {
      setSelectedPhoto(photo);
    },
    []
  );

  const renderFeedbackItem = useCallback(
    ({ item }: { item: any }) => (
      <View style={styles.feedbackItemWrap}>
        <FeedbackReviewCard
          item={item}
          apiUrl={apiUrl}
          isPhotoFailed={Boolean(photoErrorMap[item.id])}
          statusBadge={getStatusBadgeConfig(item.status)}
          colors={colors}
          isDark={isDark}
          onPhotoError={handlePhotoError}
          onPressPhoto={handlePressPhoto}
          onPressAction={openActionModal}
        />
      </View>
    ),
    [apiUrl, photoErrorMap, colors, isDark, handlePhotoError, handlePressPhoto, openActionModal]
  );

  const closeActionModal = () => {
    if (actionModal.isSubmitting) return;
    setActionModal((prev) => ({ ...prev, visible: false, error: null }));
  };

  const submitStatusUpdate = async () => {
    if (!actionModal.item) return;
    const { targetStatus, remark } = actionModal;
    const cleanRemark = remark.trim();

    if ((targetStatus === 'RESOLVED' || targetStatus === 'REJECTED') && !cleanRemark) {
      setActionModal((prev) => ({
        ...prev,
        error:
          targetStatus === 'RESOLVED'
            ? 'Resolution remark is required before marking resolved.'
            : 'Rejection reason is required before rejecting.',
      }));
      return;
    }

    setActionModal((prev) => ({ ...prev, isSubmitting: true, error: null }));
    safeHaptics.impactLight();

    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      await axios.patch(
        `${apiUrl}/feedback/${actionModal.item.id}/status`,
        {
          status: targetStatus,
          remark: cleanRemark,
          resolution_remark: cleanRemark,
        },
        { headers, timeout: 15000 }
      );

      safeHaptics.notificationSuccess();
      setActionModal((prev) => ({ ...prev, visible: false, isSubmitting: false }));
      // Refresh list to update counters and item state
      await fetchFeedback(true);
    } catch (err: any) {
      const errMsg =
        err?.response?.data?.error ||
        err?.message ||
        'Failed to update complaint status. Please try again.';
      setActionModal((prev) => ({ ...prev, isSubmitting: false, error: errMsg }));
      safeHaptics.notificationError();
    }
  };

  const getStatusBadgeConfig = (status: ComplaintStatus) => {
    switch (status) {
      case 'PENDING':
        return {
          label: 'PENDING',
          icon: '⏳',
          color: '#E8531E',
          bg: 'rgba(232, 83, 30, 0.12)',
          border: 'rgba(232, 83, 30, 0.30)',
        };
      case 'IN_PROGRESS':
        return {
          label: 'IN PROGRESS',
          icon: '⚙️',
          color: '#0369A1',
          bg: 'rgba(3, 105, 161, 0.12)',
          border: 'rgba(3, 105, 161, 0.28)',
        };
      case 'RESOLVED':
        return {
          label: 'RESOLVED',
          icon: '✅',
          color: '#15803D',
          bg: 'rgba(21, 128, 61, 0.12)',
          border: 'rgba(21, 128, 61, 0.30)',
        };
      case 'REJECTED':
        return {
          label: 'REJECTED',
          icon: '❌',
          color: '#D13B1C',
          bg: 'rgba(209, 59, 28, 0.12)',
          border: 'rgba(209, 59, 28, 0.30)',
        };
      default:
        return {
          label: 'PENDING',
          icon: '⏳',
          color: '#E8531E',
          bg: 'rgba(232, 83, 30, 0.12)',
          border: 'rgba(232, 83, 30, 0.30)',
        };
    }
  };

  const listData =
    loading || (error && feedbackList.length === 0) ? [] : filteredList;

  return (
    <GlassBackground style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <FlatList
        data={listData}
        keyExtractor={keyExtractor}
        renderItem={renderFeedbackItem}
        style={[styles.container, { backgroundColor: 'transparent' }]}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingBottom: Math.max(110, insets.bottom + 110) },
        ]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={7}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews={true}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        nestedScrollEnabled={true}
        decelerationRate="normal"
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={smartMessGlassTheme.colors.warmOrange}
          />
        }
        ListHeaderComponent={
          <>
        {/* Top Navigation Bar */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={[styles.navCircleBtn, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navArrowText, { color: isDark ? '#FFFFFF' : '#D94514' }]}>‹</Text>
          </TouchableOpacity>

          <View style={styles.navTitleWrap}>
            <View style={styles.titleRow}>
              <Text style={[styles.navTitleText, { color: colors.textPrimary }]}>Complaint Management</Text>
            </View>
            <Text style={[styles.navTitleSub, { color: colors.textMuted }]}>Supervisor Audit & Resolution</Text>
          </View>

          <TouchableOpacity
            style={[styles.navCircleBtn, { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder }]}
            onPress={() => {
              safeHaptics.impactLight();
              fetchFeedback();
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Refresh complaints list"
          >
            {loading ? (
              <ActivityIndicator size="small" color={smartMessGlassTheme.colors.warmOrange} />
            ) : (
              <Text style={[styles.navDotsText, { color: isDark ? '#FFFFFF' : '#D94514' }]}>↻</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* 5-Metric Overview Stats Card */}
        <GlassCard style={styles.summaryCard}>
          <Text style={[styles.summaryTitle, { color: colors.textPrimary }]}>Live Complaints & Audit</Text>
          <Text style={[styles.summaryDesc, { color: colors.textSecondary }]}>
            Real-time student grievances, dish photos, ratings, and resolution workflows.
          </Text>

          <View style={styles.countsGrid}>
            <View style={[styles.countCard, { backgroundColor: 'transparent', borderWidth: 0 }]}>
              <Text style={[styles.countNum, { color: isDark ? '#FFFFFF' : '#D94514' }]}>{counts.TOTAL}</Text>
              <Text style={[styles.countLbl, { color: colors.textMuted }]}>Total</Text>
            </View>
            <View style={[styles.countCard, { backgroundColor: 'transparent', borderWidth: 0 }]}>
              <Text style={[styles.countNum, { color: '#D94514' }]}>{counts.PENDING}</Text>
              <Text style={[styles.countLbl, { color: colors.textMuted }]}>Pending</Text>
            </View>
            <View style={[styles.countCard, { backgroundColor: 'transparent', borderWidth: 0 }]}>
              <Text style={[styles.countNum, { color: '#0369A1' }]}>{counts.IN_PROGRESS}</Text>
              <Text style={[styles.countLbl, { color: colors.textMuted }]}>Active</Text>
            </View>
            <View style={[styles.countCard, { backgroundColor: 'transparent', borderWidth: 0 }]}>
              <Text style={[styles.countNum, { color: '#15803D' }]}>{counts.RESOLVED}</Text>
              <Text style={[styles.countLbl, { color: colors.textMuted }]}>Resolved</Text>
            </View>
            <View style={[styles.countCard, { backgroundColor: 'transparent', borderWidth: 0 }]}>
              <Text style={[styles.countNum, { color: '#D13B1C' }]}>{counts.REJECTED}</Text>
              <Text style={[styles.countLbl, { color: colors.textMuted }]}>Rejected</Text>
            </View>
          </View>

          <View style={styles.subStatsRow}>
            <Text style={[styles.subStatText, { color: colors.textMuted }]}>
              ⭐ <Text style={{ color: '#D94514', fontWeight: '800' }}>{averageRating}</Text> Avg
              Rating
            </Text>
            <Text style={styles.subStatDivider}>•</Text>
            <Text style={[styles.subStatText, { color: colors.textMuted }]}>
              📷 <Text style={{ color: isDark ? '#FFFFFF' : '#D94514', fontWeight: '800' }}>{photoCount}</Text> Photos
            </Text>
          </View>
        </GlassCard>

        {/* Primary Status Filter (LiquidSegmentedTabs) */}
        <LiquidSegmentedTabs
          tabs={[
            { key: 'all', label: `All (${counts.TOTAL})` },
            { key: 'pending', label: `Pending (${counts.PENDING})` },
            { key: 'in_progress', label: `Active (${counts.IN_PROGRESS})` },
            { key: 'resolved', label: `Done (${counts.RESOLVED})` },
          ]}
          activeKey={
            activeFilter === 'rejected' || activeFilter === 'photos' ? '' : activeFilter
          }
          onChange={(key) => {
            safeHaptics.selection();
            setActiveFilter(key as typeof activeFilter);
          }}
          accessibilityLabel="Filter complaints by primary status"
          style={{ marginBottom: 10 }}
        />

        {/* Secondary Filter Chips (Rejected & Photos) */}
        <View style={styles.secondaryFilterRow}>
          {(
            [
              { key: 'rejected', label: `Rejected (${counts.REJECTED})` },
              { key: 'photos', label: `📷 Photos (${photoCount})` },
            ] as const
          ).map((tab) => {
            const isActive = activeFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.filterChip,
                  !isActive && { backgroundColor: colors.secondaryPillBg, borderColor: colors.secondaryPillBorder },
                  isActive && styles.filterChipActive,
                ]}
                onPress={() => {
                  safeHaptics.selection();
                  setActiveFilter(tab.key);
                }}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${tab.label}`}
                accessibilityState={{ selected: isActive }}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isDark ? '#FFFFFF' : '#D94514' },
                    isActive && styles.filterChipTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Supervisor Star Filter & Quick Sentiment Triage */}
        <GlassCard style={{ marginBottom: 12, padding: 12, gap: 10 }}>
          <View style={{ gap: 8 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: "#6A6663" }}>
              {minStarFilter > 0 ? `MIN RATING: ${minStarFilter}★+` : 'FILTER BY RATING'}
            </Text>
            <LiquidStarRating
              value={minStarFilter}
              onChange={(rating) => {
                setMinStarFilter((prev) => (prev === rating ? 0 : rating));
                safeHaptics.selection();
              }}
              accessibilityLabel="Filter feedback by minimum star rating"
            />
          </View>
          <LiquidReactionDock
            selectedId={supervisorTriageSentiment}
            onSelect={(id) => {
              setSupervisorTriageSentiment((prev) => (prev === id ? null : id));
              safeHaptics.selection();
            }}
          />
        </GlassCard>

        {/* List Content */}
        {loading && feedbackList.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={smartMessGlassTheme.colors.warmOrange} />
            <Text style={styles.loadingText}>Fetching student complaints...</Text>
          </View>
        ) : error && feedbackList.length === 0 ? (
          <GlassCard style={styles.errorContainer}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
            <GoldButton
              title="Retry Connection"
              onPress={() => fetchFeedback(false)}
              variant="primary"
              style={{ minHeight: 48, paddingHorizontal: 24 }}
            />
          </GlassCard>
        ) : null}
          </>
        }
        ListEmptyComponent={
          !loading && !(error && feedbackList.length === 0) ? (
          <GlassCard style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📝</Text>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Complaints In This Category</Text>
            <Text style={[styles.emptySub, { color: colors.textMuted }]}>
              {activeFilter === 'photos'
                ? 'No student feedback with photo evidence found yet.'
                : 'No student feedback found matching the selected filter.'}
            </Text>
          </GlassCard>
          ) : null
        }
        ListFooterComponent={<View style={{ height: 40 }} />}
      />
      <GlassBottomNav role="supervisor" activeRoute="FeedbackReview" navigation={navigation} />
      </SafeAreaView>

      {/* Full Photo Modal Viewer */}
      <Modal
        visible={Boolean(selectedPhoto)}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: isDark ? 'rgba(14, 14, 14, 0.94)' : 'rgba(255, 255, 255, 0.96)', borderColor: colors.secondaryPillBorder }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                  {selectedPhoto?.studentName} ({selectedPhoto?.rollNumber})
                </Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
                  {selectedPhoto?.mealType?.toUpperCase()} • {selectedPhoto?.createdAt}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: colors.secondaryPillBg }]}
                onPress={() => setSelectedPhoto(null)}
                accessibilityRole="button"
                accessibilityLabel="Close photo preview"
              >
                <Text style={[styles.modalCloseText, { color: isDark ? '#FFFFFF' : '#D94514' }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {selectedPhoto?.url && (
              <Image
                source={{ uri: selectedPhoto.url }}
                style={styles.fullImage}
                resizeMode="contain"
              />
            )}

            {selectedPhoto?.comment ? (
              <View style={styles.modalCommentBox}>
                <Text style={styles.modalStars}>
                  {'★'.repeat(selectedPhoto.rating || 5)}
                  {'☆'.repeat(5 - (selectedPhoto.rating || 5))}
                </Text>
                <Text style={[styles.modalCommentText, { color: colors.textPrimary }]}>"{selectedPhoto.comment}"</Text>
              </View>
            ) : null}

            <GoldButton
              title="Close Preview"
              onPress={() => setSelectedPhoto(null)}
              variant="primary"
              style={{ minHeight: 48 }}
            />
          </View>
        </View>
      </Modal>

      {/* Status Update Action Modal */}
      <Modal
        visible={actionModal.visible}
        transparent={true}
        animationType="slide"
        onRequestClose={closeActionModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxWidth: 430, backgroundColor: isDark ? 'rgba(14, 14, 14, 0.94)' : 'rgba(255, 255, 255, 0.96)', borderColor: colors.secondaryPillBorder }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Update Complaint Status</Text>
                <Text style={[styles.modalSubtitle, { color: colors.textMuted }]}>
                  {actionModal.item?.name} • {actionModal.item?.roll_number} •{' '}
                  {actionModal.item?.meal_type?.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.modalCloseBtn, { backgroundColor: colors.secondaryPillBg }]}
                onPress={closeActionModal}
                disabled={actionModal.isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Close status update modal"
              >
                <Text style={[styles.modalCloseText, { color: isDark ? '#FFFFFF' : '#D94514' }]}>✕</Text>
              </TouchableOpacity>
            </View>

            {/* Target Status Choice Chips */}
            <Text style={[styles.modalSectionLabel, { color: colors.textPrimary }]}>Select New Status:</Text>
            <View style={styles.statusChoiceRow}>
              {(['IN_PROGRESS', 'RESOLVED', 'REJECTED'] as const).map((st) => {
                const isSelected = actionModal.targetStatus === st;
                const cfg = getStatusBadgeConfig(st);
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.statusChoiceBtn,
                      isSelected && {
                        backgroundColor: cfg.bg,
                        borderColor: cfg.color,
                      },
                    ]}
                    onPress={() => {
                      safeHaptics.selection();
                      setActionModal((prev) => ({
                        ...prev,
                        targetStatus: st,
                        error: null,
                      }));
                    }}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={`Set status to ${cfg.label}`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.statusChoiceBtnText,
                        isSelected && { color: cfg.color, fontWeight: '800' },
                      ]}
                    >
                      {cfg.icon} {cfg.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Resolution Remark Input */}
            <Text style={[styles.modalSectionLabel, { color: colors.textPrimary }]}>
              {actionModal.targetStatus === 'RESOLVED'
                ? 'Resolution Remark (Mandatory):'
                : actionModal.targetStatus === 'REJECTED'
                ? 'Rejection Explanation (Mandatory):'
                : 'Supervisor Note (Optional):'}
            </Text>

            <TextInput
              style={[styles.remarkInput, { backgroundColor: 'transparent', borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(26, 25, 24, 0.08)', color: colors.textPrimary }]}
              multiline
              numberOfLines={4}
              maxLength={500}
              placeholder={
                actionModal.targetStatus === 'RESOLVED'
                  ? 'Describe corrective action taken (e.g. Prepared fresh batch, cautioned cook)...'
                  : actionModal.targetStatus === 'REJECTED'
                  ? 'State why this complaint is not actionable or duplicate...'
                  : 'Note on initial inspection or student consultation...'
              }
              placeholderTextColor={colors.textMuted}
              value={actionModal.remark}
              onChangeText={(text) =>
                setActionModal((prev) => ({ ...prev, remark: text, error: null }))
              }
              editable={!actionModal.isSubmitting}
              accessibilityLabel="Resolution remark"
            />

            <View style={styles.charCountRow}>
              <Text style={styles.charCountText}>{actionModal.remark.length}/500</Text>
            </View>

            {/* Error Message if Validation or API Fails */}
            {actionModal.error ? (
              <View style={styles.modalErrorBox}>
                <Text style={styles.modalErrorText}>⚠️ {actionModal.error}</Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            <View style={styles.modalActionButtonsRow}>
              <GoldButton
                title="Cancel"
                onPress={closeActionModal}
                disabled={actionModal.isSubmitting}
                variant="secondary"
                style={{ flex: 1, minHeight: 48 }}
              />

              <GoldButton
                title="Save Status"
                onPress={submitStatusUpdate}
                loading={actionModal.isSubmitting}
                disabled={actionModal.isSubmitting}
                variant="primary"
                style={{ flex: 1.5, minHeight: 48 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </GlassBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  safeArea: {
    flex: 1,
  },
  contentContainer: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 40,
  },
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  navCircleBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#1A1918',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  navArrowText: {
    fontFamily: 'sans-serif',
    color: '#D94514',
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    textAlign: 'center',
    fontWeight: '700',
  },
  navDotsText: {
    fontFamily: 'sans-serif',
    color: '#D94514',
    fontSize: 18,
    fontWeight: '800',
  },
  navTitleWrap: {
    flex: 1,
    flexShrink: 1,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  navAccentDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#E8531E',
    marginRight: 6,
  },
  navTitleText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  navTitleSub: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  summaryCard: {
    padding: 18,
    marginBottom: 16,
  },
  summaryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(232, 83, 30, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(232, 83, 30, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 8,
  },
  badgeAccentDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8531E',
    marginRight: 6,
  },
  badgeText: {
    fontFamily: 'sans-serif',
    color: '#D94514',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  summaryTitle: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  summaryDesc: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 14,
  },
  countsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  countCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countNum: {
    fontFamily: 'sans-serif',
    fontSize: 15,
    fontWeight: '800',
    lineHeight: 19,
    fontVariant: ['tabular-nums'],
  },
  countLbl: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  subStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(26, 25, 24, 0.08)',
    gap: 10,
  },
  subStatText: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  subStatDivider: {
    color: 'rgba(26, 25, 24, 0.25)',
    fontSize: 12,
  },
  secondaryFilterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  filterChip: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
  },
  filterChipActive: {
    backgroundColor: '#E8531E',
    borderColor: '#E8531E',
  },
  filterChipText: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    fontWeight: '700',
    color: '#D94514',
    fontVariant: ['tabular-nums'],
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  listContainer: {
    gap: 14,
  },
  feedbackItemWrap: {
    marginBottom: 14,
  },
  reviewCard: {
    padding: 16,
  },
  reviewHeader: {
    marginBottom: 8,
  },
  studentInfoWrap: {
    width: '100%',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  studentName: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 20,
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    marginLeft: 8,
  },
  statusBadgeText: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  rollBadge: {
    backgroundColor: 'rgba(232, 83, 30, 0.10)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  rollText: {
    fontFamily: 'monospace',
    color: '#D94514',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  mealBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  mealBadgeText: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metaDimText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
  },
  ratingAndDateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  starsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starsText: {
    fontFamily: 'sans-serif',
    fontSize: 14,
    color: '#E8531E',
    letterSpacing: 1,
  },
  ratingFraction: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dateText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  commentText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
    marginBottom: 10,
  },
  noCommentText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  photoContainer: {
    marginTop: 4,
    marginBottom: 12,
  },
  photoTouch: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(232, 83, 30, 0.35)',
    alignSelf: 'flex-start',
  },
  thumbnail: {
    width: 168,
    height: 110,
    backgroundColor: 'rgba(26, 25, 24, 0.06)',
  },
  photoBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(26, 25, 24, 0.78)',
    paddingVertical: 5,
    alignItems: 'center',
  },
  photoBadgeText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  photoErrorRow: {
    paddingVertical: 8,
  },
  photoErrorText: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontSize: 11,
  },
  resolutionBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 12,
  },
  resolutionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  resolutionTitle: {
    fontFamily: 'sans-serif',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  resolutionDateText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  resolutionRemarkText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 14,
    lineHeight: 19,
    marginBottom: 6,
  },
  resolutionByText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontStyle: 'italic',
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'sans-serif',
    color: '#6A6663',
    fontSize: 12,
    fontWeight: '600',
  },
  errorContainer: {
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  errorText: {
    fontFamily: 'sans-serif',
    color: '#D13B1C',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 32,
  },
  emptyTitle: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 14,
    textAlign: 'center',
    maxWidth: 280,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 25, 24, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalContent: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    shadowColor: '#1A1918',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 16,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  modalCloseBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(26, 25, 24, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#D94514',
    fontSize: 15,
    fontWeight: '800',
  },
  modalSectionLabel: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
    marginTop: 6,
  },
  statusChoiceRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  statusChoiceBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChoiceBtnText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  remarkInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.62)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    borderRadius: 14,
    padding: 12,
    color: '#1A1918',
    fontFamily: 'sans-serif',
    fontSize: 14,
    textAlignVertical: 'top',
    minHeight: 88,
  },
  charCountRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  charCountText: {
    fontFamily: 'sans-serif',
    color: '#5C5855',
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  modalErrorBox: {
    backgroundColor: 'rgba(209, 59, 28, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(209, 59, 28, 0.30)',
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
  },
  modalErrorText: {
    fontFamily: 'sans-serif',
    color: '#D13B1C',
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  modalActionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  fullImage: {
    width: '100%',
    height: 260,
    borderRadius: 12,
    backgroundColor: 'rgba(26, 25, 24, 0.08)',
    marginBottom: 12,
  },
  modalCommentBox: {
    backgroundColor: 'rgba(26, 25, 24, 0.05)',
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
  },
  modalStars: {
    color: '#E8531E',
    fontSize: 12,
    marginBottom: 4,
  },
  modalCommentText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 14,
    fontStyle: 'italic',
  },
});

export default FeedbackReviewScreen;
