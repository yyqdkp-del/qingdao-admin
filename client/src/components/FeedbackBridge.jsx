import { useEffect } from 'react';
import { App } from 'antd';
import { setFeedbackApi } from '../utils/feedback';

export default function FeedbackBridge() {
  const api = App.useApp();

  useEffect(() => {
    setFeedbackApi(api);
    return () => setFeedbackApi(null);
  }, [api]);

  return null;
}
