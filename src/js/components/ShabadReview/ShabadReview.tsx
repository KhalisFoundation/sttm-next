'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { buildApiUrl } from '@sttm/banidb';
import { Box, Icon, PrimaryButton } from '@khalisfoundation/sikhi-ui';

import VerseReview from './VerseReview';
import ShabadRating from './ShabadRating';
import ShabadReviewSkeleton from './ShabadReviewSkeleton';
import { TEXTS, LOCAL_STORAGE_KEY_FOR_PENDING_SHABAD_REVIEW } from '@/constants';
import { Verse } from './interfaces';
import { FeedbackData, VerseFeedback, RatingType } from '@/types/shabad-review';
import { showToast } from '@/util';
import { useGetUser } from '@/hooks';
import { IUser } from '@/types/user';
import { readLocalStorage, writeLocalStorage, removeLocalStorage } from '@/util/localstorage';

interface ShabadReviewProps {
  shabadId: string;
}

const ShabadReview: React.FC<ShabadReviewProps> = ({ shabadId }) => {
  const [data, setData] = useState<{ verses: Verse[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const shabadFeedbackRef = useRef<HTMLTextAreaElement | null>(null);
  const teekaFeedbackRef = useRef<HTMLTextAreaElement | null>(null);
  const sourceRef = useRef<HTMLInputElement | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const { user } = useGetUser<IUser>();

  const [feedbackData, setFeedbackData] = useState<FeedbackData>({
    rating: {
      accuracy: 0,
      readability: 0,
      tone: 0,
      appropriateness: 0,
    },
    overallFeedback: '',
    teekaFeedback: '',
    source: '',
    verses: [],
    email: '',
    shabadId: parseInt(shabadId, 10),
  });

  const addVerseFeedback = (feedbackObj: VerseFeedback) => {
    setFeedbackData((prev) => {
      const existingIndex = prev.verses.findIndex(
        (verse) => verse.verseId === feedbackObj.verseId,
      );
      const updatedVerses =
        existingIndex >= 0
          ? prev.verses.map((verse, index) =>
              index === existingIndex ? feedbackObj : verse,
            )
          : [...prev.verses, feedbackObj];
      return { ...prev, verses: updatedVerses };
    });
  };

  const addStarRating = (rating: number, type: RatingType) => {
    setFeedbackData((prev) => ({
      ...prev,
      rating: { ...prev.rating, [type]: rating },
    }));
  };

  // Resolves to whether the review was accepted; "submitted" used to show even
  // when the upstream had failed.
  const postFeedback = async (payload: FeedbackData): Promise<boolean> => {
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`feedback: ${res.status}`);
      setSubmitted(true);
      return true;
    } catch (error) {
      console.error('Error submitting feedback:', error);
      showToast(TEXTS.SHABAD_RATING.SUBMIT_ERROR);
      return false;
    }
  };

  const submitFeedback = async () => {
    const comment = shabadFeedbackRef.current?.value || '';
    const teekaFeedback = teekaFeedbackRef.current?.value || '';
    const source = sourceRef.current?.value || '';
    const dataToSubmit: FeedbackData = {
      ...feedbackData,
      overallFeedback: comment,
      teekaFeedback,
      source,
    };

    const hasMissingRating = Object.values(dataToSubmit.rating).some((value) => value === 0);
    if (hasMissingRating) {
      showToast(TEXTS.SHABAD_RATING.MISSING_RATING_ERROR);
      return;
    }

    if (!user) {
      writeLocalStorage(LOCAL_STORAGE_KEY_FOR_PENDING_SHABAD_REVIEW, JSON.stringify(dataToSubmit));
      window.location.href = `${process.env.SP_API}/login/sso?redirect_url=${encodeURIComponent(
        window.location.href,
      )}`;
      return;
    }

    setFeedbackData(dataToSubmit);
    postFeedback(dataToSubmit);
  };

  // Pull any previously-submitted feedback so the form opens populated.
  useEffect(() => {
    if (user && user.email) {
      const fetchUserFeedback = async () => {
        try {
          const response = await fetch(`/api/feedback/${shabadId}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: user.email }),
          });
          const json = await response.json();
          if (json?.feedback) {
            setFeedbackData(json.feedback);
          }
        } catch (error) {
          console.error('Error fetching feedback:', error);
        }
      };
      fetchUserFeedback();
      setFeedbackData((prev) => ({ ...prev, email: user.email }));
    }
  }, [user, shabadId]);

  // After SSO login the user lands back here — replay the pending payload
  // we stashed before redirecting so they don't have to re-fill the form.
  useEffect(() => {
    if (!user) return;
    const pendingDataStr = readLocalStorage(LOCAL_STORAGE_KEY_FOR_PENDING_SHABAD_REVIEW);
    if (!pendingDataStr) return;
    try {
      const pendingData: FeedbackData = JSON.parse(pendingDataStr);
      if (pendingData.shabadId === parseInt(shabadId, 10)) {
        setFeedbackData(pendingData);
        // Forget the stash only once the review has gone through.
        postFeedback(pendingData).then((sent) => {
          if (sent) removeLocalStorage(LOCAL_STORAGE_KEY_FOR_PENDING_SHABAD_REVIEW);
        });
        if (shabadFeedbackRef.current && teekaFeedbackRef.current && sourceRef.current) {
          shabadFeedbackRef.current.value = pendingData.overallFeedback;
          teekaFeedbackRef.current.value = pendingData.teekaFeedback;
          sourceRef.current.value = pendingData.source;
        }
      }
    } catch (e) {
      console.error('Error parsing pending feedback:', e);
      removeLocalStorage(LOCAL_STORAGE_KEY_FOR_PENDING_SHABAD_REVIEW);
    }
  }, [user, shabadId]);

  useEffect(() => {
    let cancelled = false;
    const url = buildApiUrl({
      random: false,
      id: parseInt(shabadId, 10),
      API_URL: process.env.API_URL,
    });
    setLoading(true);
    fetch(url)
      .then((res) => res.json())
      .then((json) => {
        if (!cancelled) {
          setData(json);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [shabadId]);

  // Generic callback ref used by overallFeedback / teekaFeedback / source
  // textareas + input. Lets a saved value seed an uncontrolled field
  // without fighting the onInput resize handler.
  const setTextAreaRef = useCallback(
    (
      node: HTMLTextAreaElement | HTMLInputElement | null,
      nodeRef: React.MutableRefObject<HTMLTextAreaElement | HTMLInputElement | null>,
      savedValue: string,
    ) => {
      nodeRef.current = node;
      if (node && savedValue && node.value !== savedValue) {
        node.value = savedValue;
        if (node instanceof HTMLTextAreaElement) {
          node.style.height = 'auto';
          node.style.height = node.scrollHeight + 'px';
        }
      }
    },
    [feedbackData.overallFeedback, feedbackData.teekaFeedback, feedbackData.source],
  );

  const resizeTextarea = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    e.target.style.height = 'auto';
    e.target.style.height = e.target.scrollHeight + 'px';
  };

  if (loading || !data) {
    return <ShabadReviewSkeleton />;
  }

  return (
    <div className="shabad-review-page">
      <header className="shabad-review-page__header">
        <h1 className="shabad-review-page__title">{TEXTS.SHABAD_RATING.HEADING}</h1>
        <p className="shabad-review-page__subtitle">{TEXTS.SHABAD_RATING.TAGLINE}</p>
      </header>

      <div className="shabad-review-page__body">
        <section className="shabad-review-page__verses">
          <h2 className="shabad-review-page__section-title">Review each verse</h2>
          <div className="shabad-review-page__verse-list">
            {data.verses.map((verse) => (
              <VerseReview
                key={`verse${verse.verseId}`}
                verse={verse}
                updateFeedback={addVerseFeedback}
                currentFeedback={
                  feedbackData.verses.find((feedback) => feedback.verseId === verse.verseId) || null
                }
              />
            ))}
          </div>
        </section>

        <aside className="shabad-review-page__feedback">
          <Box variant="glass" className="shabad-review-card">
            {submitted ? (
              <div className="shabad-review-card__submitted">
                <h2 className="shabad-review-card__title">Thank you</h2>
                <p className="shabad-review-card__body">
                  Your feedback has been submitted and will help others understand the gurbani better.
                </p>
                <div className="shabad-review-card__actions">
                  <PrimaryButton variant="default" size="base">
                    <Icon name="send-solid" size={18} />
                    <span>Review another</span>
                  </PrimaryButton>
                  <PrimaryButton variant="outline" size="base" onClick={() => setSubmitted(false)}>
                    Edit review
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <>
                <ShabadRating updateRating={addStarRating} currentRating={feedbackData.rating} />

                <div className="shabad-review-card__field">
                  <label className="shabad-review-card__label" htmlFor="shabadFeedback">
                    {TEXTS.SHABAD_RATING.FEEDBACK}
                  </label>
                  <textarea
                    id="shabadFeedback"
                    name="shabadFeedback"
                    ref={(node) =>
                      setTextAreaRef(node, shabadFeedbackRef, feedbackData.overallFeedback)
                    }
                    onInput={resizeTextarea}
                    className="shabad-review-card__textarea"
                    placeholder="Enter your feedback here"
                  />
                </div>

                <hr className="shabad-review-card__divider" />

                <div className="shabad-review-card__field">
                  <label className="shabad-review-card__label" htmlFor="teekaFeedback">
                    {TEXTS.SHABAD_RATING.TEEKA_REVIEW_HEADING}
                  </label>
                  <p className="shabad-review-card__help">
                    {TEXTS.SHABAD_RATING.TEEKA_REVIEW_TAGLINE}
                  </p>
                  <textarea
                    id="teekaFeedback"
                    name="teekaFeedback"
                    ref={(node) =>
                      setTextAreaRef(node, teekaFeedbackRef, feedbackData.teekaFeedback)
                    }
                    onInput={resizeTextarea}
                    className="shabad-review-card__textarea"
                    placeholder={TEXTS.SHABAD_RATING.TEEKA_REVIEW_PLACEHOLDER}
                  />
                </div>

                <hr className="shabad-review-card__divider" />

                <div className="shabad-review-card__field">
                  <label className="shabad-review-card__label" htmlFor="source">
                    {TEXTS.SHABAD_RATING.SOURCE_HEADING}
                  </label>
                  <p className="shabad-review-card__help">{TEXTS.SHABAD_RATING.SOURCE_TAGLINE}</p>
                  <input
                    id="source"
                    type="text"
                    name="source"
                    ref={(node) => setTextAreaRef(node, sourceRef, feedbackData.source)}
                    className="shabad-review-card__input"
                    placeholder="Enter the source URL"
                  />
                </div>

                <div className="shabad-review-card__actions">
                  <PrimaryButton
                    variant="default"
                    size="base"
                    onClick={submitFeedback}
                  >
                    <Icon name="send-solid" size={18} />
                    <span>{TEXTS.SHABAD_RATING.SUBMIT_FEEDBACK}</span>
                  </PrimaryButton>
                </div>
              </>
            )}
          </Box>
        </aside>
      </div>
    </div>
  );
};

export default ShabadReview;
