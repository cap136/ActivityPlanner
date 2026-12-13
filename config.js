/* =====================================================================
   ACTIVITY PLANNER SETTINGS FOR THIS COPY
   api:        the Activity Planner Apps Script web app link (connect/planner-connect.gs → Deploy → Web app).
               It sends the library live from the Craft & Activity Planner sheet and saves plans.
               Leave '' and the site still works: it uses the starter activity list from Activity Recipes,
               plans save in this browser only, and Shared rooms stay off.
   plannerUrl: the Lesson Planner that "Send to Lesson Planner" opens (each person can change theirs in Settings).
   surveyUrl:  the parent survey Google Form link (optional; can also be pasted on the Parent survey page).
   ===================================================================== */
window.AP_CONFIG = {
  api: '',
  plannerUrl: 'https://cap136.github.io/LessonPlanner/',
  surveyUrl: ''
};
