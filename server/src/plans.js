// What each plan can do. The server checks these limits; the client only displays them.
// Safety warnings are never limited: free users see every warning.
const free = { maxProducts: 5, maxCompare: 3, historyItems: 5, diaryDays: 30, detailedAnalysis: false, weeklyPlanner: false };
const premium = { maxProducts: 50, maxCompare: 10, historyItems: 200, diaryDays: null, detailedAnalysis: true, weeklyPlanner: true };

export const PLANS = { free, premium, admin: premium };
export const limitsFor = (user) => PLANS[user.role];
