// Weighted popularity score. Every factor is normalized to [0, 1].
export const calculatePopularityScore = (poll, nowMs = Date.now(), recentVotes = 0) => {
  const createdAt = new Date(poll.createdAt).getTime();
  const ageHours = Math.max(0, (nowMs - createdAt) / 3_600_000);
  const freshness = Math.max(0, 1 - ageHours / 24);
  const voteFactor = Math.min(1, Math.max(0, Number(poll.totalVotes || 0)) / 100);
  const recentActivity = Math.min(1, Math.max(0, Number(recentVotes || 0)) / 20);
  const commentFactor = Math.min(1, Math.max(0, Number(poll.commentsCount || 0)) / 15);
  return Number((voteFactor * 50 + recentActivity * 25 + commentFactor * 15 + freshness * 10).toFixed(4));
};
