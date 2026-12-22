import {
  runPollRankingAndCleanup,
  getLastAutomationSummary,
} from "../../jobs/pollAutomation.job.js";

export const triggerPollMaintenance = async (req, res, next) => {
  try {
    const retentionLimit = req.body?.retentionLimit ?? 20;
    const summary = await runPollRankingAndCleanup({ retentionLimit });
    res.status(200).json({
      success: true,
      summary,
    });
  } catch (err) {
    next(err);
  }
};

export const getPollMaintenanceStatus = (req, res) => {
  res.status(200).json({
    success: true,
    ...getLastAutomationSummary(),
  });
};