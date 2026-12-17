import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
} from 'react-native';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassBackground } from '../components/GlassBackground';
import { GlassCard } from '../components/GlassCard';
import { GlassBottomNav } from '../components/GlassBottomNav';
import {
  HoldToDeletePill,
  LiquidSegmentedTabs,
  MagneticSavePill,
  VoiceNoteChamber,
} from '../components/liquid';
import { smartMessGlassTheme } from '../theme/smartMessGlassTheme';
import { safeHaptics } from '../utils/haptics';
import {
  resolvePhotoUrl,
  validateFeedbackResponse,
  FeedbackItem,
  ComplaintStatus,
} from '../utils/countUtils';

interface Props {
  navigation?: any;
}

export const StudentComplaintHistoryScreen: React.FC<Props> = ({ navigation }) => {
  const { apiUrl, token, user } = useAuth();
  const { isDark, colors } = useTheme();
  const insets = useSafeAreaInsets();
  const accentInk = isDark ? '#FF9E57' : '#D94514';
  const secondaryInk = isDark ? '#E7E5E4' : '#5C5855';

  const [feedbackList, setFeedbackList] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [photoErrorMap, setPhotoErrorMap] = useState<Record<string, boolean>>({});
  const [activeFilter, setActiveFilter] = useState<
    'all' | 'pending' | 'in_progress' | 'resolved' | 'rejected'
  >('all');

  const [selectedPhoto, setSelectedPhoto] = useState<{
    url: string;
    mealType: string;
    rating: number;
    comment?: string;
    createdAt?: string;
  } | null>(null);

  const reqIdRef = useRef<number>(0);
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceDurationSec, setVoiceDurationSec] = useState(0);
  const [hasVoiceDraft, setHasVoiceDraft] = useState(false);
  const [voiceDraftSaved, setVoiceDraftSaved] = useState(false);

  const fetchMyFeedback = async (silent = false) => {
    if (!silent) setLoading(true);
    const reqId = ++reqIdRef.current;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    try {
      const res = await axios.get(`${apiUrl}/feedback/my`, { headers, timeout: 12000 });
      if (reqId === reqIdRef.current) {
        const val = validateFeedbackResponse(res.data);
        if (val.isValid) {
          setFeedbackList(val.items);
          setError(null);
        } else {
          setError(val.error || 'Unable to parse complaints history');
        }
      }
    } catch (err: any) {
      if (reqId === reqIdRef.current) {
        const msg =
          err?.response?.data?.error ||
          err?.message ||
          'Failed to load your complaints. Check server connection.';
        setError(msg);
      }
    } finally {
      if (reqId === reqIdRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  useEffect(() => {
    if (!voiceRecording) return;
    const timer = setInterval(() => {
      setVoiceDurationSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [voiceRecording]);

  const handleToggleVoiceRecord = () => {
    if (voiceRecording) {
      setVoiceRecording(false);
      setHasVoiceDraft(true);
      safeHaptics.notificationSuccess();
    } else {
      setVoiceDurationSec(0);
      setHasVoiceDraft(false);
      setVoiceDraftSaved(false);
      setVoiceRecording(true);
      safeHaptics.selection();
    }
  };

  useEffect(() => {
    fetchMyFeedback();
  }, [apiUrl, token]);

  const onRefresh = () => {
    setRefreshing(true);
    safeHaptics.impactLight();
    fetchMyFeedback(true);
  };

  const counts = {
    TOTAL: feedbackList.length,
    PENDING: feedbackList.filter((f) => f.status === 'PENDING').length,
    IN_PROGRESS: feedbackList.filter((f) => f.status === 'IN_PROGRESS').length,
    RESOLVED: feedbackList.filter((f) => f.status === 'RESOLVED').length,
    REJECTED: feedbackList.filter((f) => f.status === 'REJECTED').length,
  };

  const filteredList = feedbackList.filter((item) => {
    if (activeFilter === 'pending') return item.status === 'PENDING';
    if (activeFilter === 'in_progress') return item.status === 'IN_PROGRESS';
    if (activeFilter === 'resolved') return item.status === 'RESOLVED';
    if (activeFilter === 'rejected') return item.status === 'REJECTED';
    return true;
  });

  const getStatusBadgeConfig = (status: ComplaintStatus) => {
    switch (status) {
      case 'PENDING':
        return {
          label: 'Awaiting Review',
          icon: '⏳',
          color: '#B45309',
          bg: 'rgba(180, 83, 9, 0.12)',
          border: 'rgba(180, 83, 9, 0.30)',
        };
      case 'IN_PROGRESS':
        return {
          label: 'Investigating',
          icon: '⚙️',
          color: '#0369A1',
          bg: 'rgba(3, 105, 161, 0.12)',
          border: 'rgba(3, 105, 161, 0.28)',
        };
      case 'RESOLVED':
        return {
          label: 'Resolved',
          icon: '✅',
          color: '#22C55E',
          bg: 'rgba(21, 128, 61, 0.12)',
          border: 'rgba(21, 128, 61, 0.30)',
        };
      case 'REJECTED':
        return {
          label: 'Closed / Rejected',
          icon: '❌',
          color: '#F87171',
          bg: 'rgba(209, 59, 28, 0.12)',
          border: 'rgba(209, 59, 28, 0.30)',
        };
      default:
        return {
          label: 'Awaiting Review',
          icon: '⏳',
          color: '#B45309',
          bg: 'rgba(180, 83, 9, 0.12)',
          border: 'rgba(180, 83, 9, 0.30)',
        };
    }
  };

  return (
    <GlassBackground style={styles.container}>
      <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        style={[styles.container, { backgroundColor: 'transparent' }]}
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: 12, paddingBottom: Math.max(insets.bottom, 24) + 96 },
        ]}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews={true}
        keyboardShouldPersistTaps="handled"
        overScrollMode="never"
        nestedScrollEnabled={true}
        decelerationRate="normal"
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E8531E" colors={['#E8531E']} />
        }
      >
        {/* Navigation Header */}
        <View style={styles.navBar}>
          <TouchableOpacity
            style={[styles.navCircleBtn, isDark && { backgroundColor: 'rgba(16, 14, 13, 0.72)', borderColor: 'rgba(255, 255, 255, 0.14)' }]}
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={[styles.navArrowText, { color: accentInk }]}>‹</Text>
          </TouchableOpacity>

          <View style={styles.navTitleWrap}>
            <View style={styles.titleRow}>
              <Text style={[styles.navTitleText, { color: accentInk }]} accessibilityRole="header">My Complaints</Text>
            </View>
            <Text style={[styles.navTitleSub, { color: secondaryInk }]}>Track Grievance Resolutions</Text>
          </View>

          <TouchableOpacity
            style={[styles.navCircleBtn, isDark && { backgroundColor: 'rgba(16, 14, 13, 0.72)', borderColor: 'rgba(255, 255, 255, 0.14)' }]}
            onPress={() => {
              safeHaptics.impactLight();
              fetchMyFeedback();
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Refresh complaints"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#E8531E" />
            ) : (
              <Text style={[styles.navDotsText, { color: accentInk }]}>↻</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Summary Card */}
        <GlassCard style={styles.summaryCard}>
          <Text style={[styles.summaryTitle, { color: accentInk }]}>Complaint Status & Feedback</Text>
          <Text style={[styles.summaryDesc, { color: secondaryInk }]}>
            View real-time investigation progress and supervisor action notes for your submitted mess
            feedback.
          </Text>

          {/* Counts Grid */}
          <View style={styles.countsGrid}>
            <View style={[styles.countCard, { borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(217, 69, 20, 0.24)' }]}>
              <Text style={[styles.countNum, { color: accentInk }]}>{counts.TOTAL}</Text>
              <Text style={[styles.countLbl, { color: secondaryInk }]}>Submitted</Text>
            </View>
            <View style={[styles.countCard, { borderColor: 'rgba(180, 83, 9, 0.28)' }]}>
              <Text style={[styles.countNum, { color: '#B45309' }]}>{counts.PENDING}</Text>
              <Text style={styles.countLbl}>Pending</Text>
            </View>
            <View style={[styles.countCard, { borderColor: 'rgba(3, 105, 161, 0.28)' }]}>
              <Text style={[styles.countNum, { color: '#0369A1' }]}>{counts.IN_PROGRESS}</Text>
              <Text style={styles.countLbl}>In Progress</Text>
            </View>
            <View style={[styles.countCard, { borderColor: 'rgba(21, 128, 61, 0.28)' }]}>
              <Text style={[styles.countNum, { color: '#22C55E' }]}>{counts.RESOLVED}</Text>
              <Text style={styles.countLbl}>Resolved</Text>
            </View>
          </View>
        </GlassCard>

        {/* Status Filter Tabs (SDF LiquidSegmentedTabs) */}
        <LiquidSegmentedTabs
          tabs={[
            { key: 'all', label: 'All' },
            { key: 'pending', label: 'Pending' },
            { key: 'in_progress', label: 'Active' },
            { key: 'resolved', label: 'Resolved' },
            { key: 'rejected', label: 'Closed' },
          ]}
          activeKey={activeFilter}
          onChange={(key) =>
            setActiveFilter(key as 'all' | 'pending' | 'in_progress' | 'resolved' | 'rejected')
          }
          style={styles.filterScrollWrapper}
          accessibilityLabel="Filter complaints by status"
        />

        {/* Voice Grievance Note Composer (VoiceNoteChamber + HoldToDeletePill) */}
        <GlassCard style={{ marginBottom: 14, padding: 14, gap: 10 }}>
          <VoiceNoteChamber
            recording={voiceRecording}
            durationSec={voiceDurationSec}
            audioLevel={voiceRecording ? 0.72 : 0.2}
            onToggleRecord={handleToggleVoiceRecord}
            label="Voice Grievance Note"
          />
          {hasVoiceDraft && !voiceRecording && (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <MagneticSavePill
                saved={voiceDraftSaved}
                onToggle={(next) => {
                  setVoiceDraftSaved(next);
                  safeHaptics.selection();
                }}
                label="Save Draft"
                savedLabel="Draft Saved"
                collectionLabel="Voice Grievance"
              />
              <HoldToDeletePill
                label="Hold to Discard Draft"
                holdingLabel="Keep Holding…"
                confirmedLabel="Draft Discarded"
                onDeleteConfirm={() => {
                  setHasVoiceDraft(false);
                  setVoiceDraftSaved(false);
                  setVoiceDurationSec(0);
                  safeHaptics.notificationWarning();
                }}
              />
            </View>
          )}
        </GlassCard>

        {/* List Content */}
        {loading && feedbackList.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#E8531E" />
            <Text style={styles.loadingText}>Loading your complaint history...</Text>
          </View>
        ) : error && feedbackList.length === 0 ? (
          <GlassCard style={styles.errorContainer}>
            <Text style={styles.errorText}>⚠️ {error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => fetchMyFeedback(false)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Retry loading complaints"
            >
              <Text style={styles.retryBtnText}>Retry Connection</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : filteredList.length === 0 ? (
          <GlassCard style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>📋</Text>
            <Text style={[styles.emptyTitle, { color: accentInk }]}>No Complaints Found</Text>
            <Text style={[styles.emptySub, { color: secondaryInk }]}>
              {activeFilter === 'all'
                ? "You haven't submitted any complaints or feedback yet."
                : `No complaints found with status '${activeFilter}'.`}
            </Text>
          </GlassCard>
        ) : (
          <View style={styles.listContainer}>
            {filteredList.map((item) => {
              const resolvedUrl = resolvePhotoUrl(item.photo_url, apiUrl);
              const isPhotoFailed = photoErrorMap[item.id];
              const mealBadgeColor =
                item.meal_type === 'breakfast'
                  ? '#E8531E'
                  : item.meal_type === 'lunch'
                  ? '#B45309'
                  : item.meal_type === 'snacks'
                  ? '#0369A1'
                  : item.meal_type === 'dinner'
                  ? '#22C55E'
                  : '#A8A29E';

              const statusBadge = getStatusBadgeConfig(item.status);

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
                <GlassCard key={item.id} style={styles.complaintCard}>
                  {/* Top Bar: Meal Pill + Status Badge */}
                  <View style={styles.cardTopRow}>
                    <View style={[styles.mealBadge, { borderColor: mealBadgeColor }]}>
                      <Text style={[styles.mealBadgeText, { color: mealBadgeColor }]}>
                        {item.meal_type.toUpperCase()}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: statusBadge.bg,
                          borderColor: statusBadge.border,
                        },
                      ]}
                    >
                      <Text style={[styles.statusBadgeText, { color: statusBadge.color }]}>
                        {statusBadge.icon} {statusBadge.label}
                      </Text>
                    </View>
                  </View>

                  {/* Rating & Submission Time */}
                  <View style={styles.ratingAndDateRow}>
                    <View style={styles.starsBox}>
                      <Text style={styles.starsText}>
                        {'★'.repeat(item.rating)}
                        {'☆'.repeat(5 - item.rating)}
                      </Text>
                      <Text style={[styles.ratingFraction, { color: accentInk }]}>{item.rating}/5</Text>
                    </View>
                    <Text style={[styles.dateText, { color: secondaryInk }]}>{formattedDate}</Text>
                  </View>

                  {/* Student's Comment */}
                  {item.comments ? (
                    <Text style={[styles.commentText, { color: colors.textPrimary }]}>"{item.comments}"</Text>
                  ) : (
                    <Text style={[styles.noCommentText, { color: secondaryInk }]}>No written note attached</Text>
                  )}

                  {/* Photo Preview Thumbnail */}
                  {resolvedUrl && !isPhotoFailed ? (
                    <View style={styles.photoContainer}>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => {
                          safeHaptics.impactLight();
                          setSelectedPhoto({
                            url: resolvedUrl,
                            mealType: item.meal_type,
                            rating: item.rating,
                            comment: item.comments,
                            createdAt: formattedDate,
                          });
                        }}
                        style={styles.photoTouch}
                        accessibilityRole="button"
                        accessibilityLabel={`View attached ${item.meal_type} feedback photo`}
                      >
                        <Image
                          source={{ uri: resolvedUrl }}
                          style={styles.thumbnail}
                          resizeMode="cover"
                          onError={() => {
                            setPhotoErrorMap((prev) => ({ ...prev, [item.id]: true }));
                          }}
                        />
                        <View style={styles.photoBadge}>
                          <Text style={styles.photoBadgeText}>🔍 View Attached Photo</Text>
                        </View>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {/* Supervisor Resolution / Action Remark */}
                  {item.resolution_remark ? (
                    <View
                      style={[
                        styles.resolutionBox,
                        {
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
                              color: item.status === 'REJECTED' ? '#F87171' : '#22C55E',
                            },
                          ]}
                        >
                          {item.status === 'REJECTED'
                            ? '🚫 Supervisor Rejection Reason'
                            : '📋 Supervisor Resolution Action'}
                        </Text>
                        {formattedResolvedDate ? (
                          <Text style={styles.resolutionDateText}>{formattedResolvedDate}</Text>
                        ) : null}
                      </View>
                      <Text style={[styles.resolutionRemarkText, { color: colors.textPrimary }]}>{item.resolution_remark}</Text>
                      <Text style={styles.resolutionByText}>
                        Reviewed by {supervisorAttribution}
                      </Text>
                    </View>
                  ) : item.status === 'IN_PROGRESS' ? (
                    <View style={styles.inProgressBox}>
                      <Text style={styles.inProgressText}>
                        ⚙️ Mess supervisor has acknowledged this feedback and is actively
                        investigating kitchen preparation.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.pendingBox}>
                      <Text style={styles.pendingText}>
                        ⏳ Submitted to mess supervisor. You will be notified when resolution action is taken.
                      </Text>
                    </View>
                  )}
                </GlassCard>
              );
            })}
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
      </SafeAreaView>
      <GlassBottomNav role="student" activeRoute="StudentComplaintHistory" navigation={navigation} />

      {/* Photo Preview Modal */}
      <Modal
        visible={Boolean(selectedPhoto)}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedPhoto(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>
                  {selectedPhoto?.mealType?.toUpperCase()} Feedback Photo
                </Text>
                <Text style={styles.modalSubtitle}>{selectedPhoto?.createdAt}</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setSelectedPhoto(null)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Close photo preview"
              >
                <Text style={styles.modalCloseText}>✕</Text>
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
                <Text style={styles.modalCommentText}>"{selectedPhoto.comment}"</Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.modalDoneBtn}
              onPress={() => setSelectedPhoto(null)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Close preview"
            >
              <Text style={styles.modalDoneBtnText}>Close Preview</Text>
            </TouchableOpacity>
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
  contentContainer: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingTop: 16,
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
    borderRadius: 16,
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#A8A29E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  navArrowText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 22,
    lineHeight: 26,
    includeFontPadding: false,
    textAlign: 'center',
    fontWeight: '700',
  },
  navDotsText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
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
  navAmberDot: {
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
    color: '#A8A29E',
    fontSize: 11,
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
    backgroundColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 8,
  },
  badgeAmberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E8531E',
    marginRight: 6,
  },
  badgeText: {
    fontFamily: 'sans-serif',
    color: '#E8531E',
    fontSize: 9.5,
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
    color: '#A8A29E',
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 14,
  },
  countsGrid: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 4,
  },
  countCard: {
    flex: 1,
    backgroundColor: 'transparent',
    borderWidth: 0,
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
    color: '#A8A29E',
    fontSize: 9.5,
    fontWeight: '700',
    marginTop: 2,
  },
  filterScrollWrapper: {
    marginBottom: 16,
  },
  listContainer: {
    gap: 14,
  },
  complaintCard: {
    padding: 16,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  mealBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  mealBadgeText: {
    fontFamily: 'sans-serif',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontFamily: 'sans-serif',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.4,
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
    fontSize: 13,
    color: '#E8531E',
    letterSpacing: 1,
  },
  ratingFraction: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 10,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dateText: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 10.5,
    fontVariant: ['tabular-nums'],
  },
  commentText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 13,
    lineHeight: 18,
    fontStyle: 'italic',
    marginBottom: 10,
  },
  noCommentText: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 11,
    fontStyle: 'italic',
    marginBottom: 8,
  },
  photoContainer: {
    marginTop: 4,
    marginBottom: 10,
  },
  photoTouch: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 0,
    alignSelf: 'flex-start',
    minWidth: 48,
    minHeight: 48,
  },
  thumbnail: {
    width: 160,
    height: 105,
    backgroundColor: 'transparent',
  },
  photoBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(26, 25, 24, 0.78)',
    paddingVertical: 4,
    alignItems: 'center',
  },
  photoBadgeText: {
    fontFamily: 'sans-serif',
    color: '#D94514',
    fontSize: 10,
    fontWeight: '700',
  },
  resolutionBox: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    paddingVertical: 8,
    paddingHorizontal: 0,
    marginTop: 6,
  },
  resolutionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  resolutionTitle: {
    fontFamily: 'sans-serif',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  resolutionDateText: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 10,
    fontVariant: ['tabular-nums'],
  },
  resolutionRemarkText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 12.5,
    lineHeight: 17,
    marginBottom: 6,
  },
  resolutionByText: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 10,
    fontStyle: 'italic',
  },
  inProgressBox: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    paddingVertical: 6,
    paddingHorizontal: 0,
    marginTop: 6,
  },
  inProgressText: {
    fontFamily: 'sans-serif',
    color: '#0369A1',
    fontSize: 11.5,
    lineHeight: 16,
  },
  pendingBox: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    paddingVertical: 6,
    paddingHorizontal: 0,
    marginTop: 6,
  },
  pendingText: {
    fontFamily: 'sans-serif',
    color: '#B45309',
    fontSize: 11.5,
    lineHeight: 16,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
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
    color: '#F87171',
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 0,
  },
  retryBtnText: {
    fontFamily: 'sans-serif',
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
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
    fontSize: 14,
    fontWeight: '800',
  },
  emptySub: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 280,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(26, 25, 24, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 430,
    backgroundColor: 'rgba(14, 14, 14, 0.85)',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    shadowColor: '#A8A29E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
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
    fontSize: 15,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontFamily: 'sans-serif',
    color: '#A8A29E',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  modalCloseBtn: {
    minWidth: 48,
    minHeight: 48,
    borderRadius: 24,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#1A1918',
    fontSize: 14,
    fontWeight: '800',
  },
  fullImage: {
    width: '100%',
    height: 260,
    borderRadius: 12,
    backgroundColor: 'transparent',
    marginBottom: 12,
  },
  modalCommentBox: {
    backgroundColor: 'transparent',
    borderRadius: 0,
    paddingVertical: 8,
    paddingHorizontal: 0,
    marginBottom: 14,
    borderWidth: 0,
  },
  modalStars: {
    color: '#E8531E',
    fontSize: 12,
    marginBottom: 4,
  },
  modalCommentText: {
    fontFamily: 'sans-serif',
    color: '#1A1918',
    fontSize: 12,
    fontStyle: 'italic',
  },
  modalDoneBtn: {
    ...smartMessGlassTheme.buttonPrimary,
    borderRadius: 14,
    minHeight: 48,
  },
  modalDoneBtnText: {
    fontFamily: 'sans-serif',
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

export default StudentComplaintHistoryScreen;

