let feedbackApi = null;

export function setFeedbackApi(api) {
  feedbackApi = api;
}

export function notifySuccess(content) {
  if (feedbackApi?.message) {
    feedbackApi.message.success(content);
    return;
  }
  console.log(content);
}

export function notifyError(content) {
  if (feedbackApi?.message) {
    feedbackApi.message.error(content);
    return;
  }
  console.error(content);
}
