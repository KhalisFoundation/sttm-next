import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import parse from 'html-react-parser';
import { FatehLinkBar, PrimaryButton, Icon, Accordion, AccordionItem } from '@sikhi-ui/core';

import PageLoader from '../PageLoader';

import { pageView, trackEvent, ACTIONS } from '@/util/analytics';
import { getTrailingParameter } from '@/util/url';
import { ROUTES } from '@/routes';
import RehatMaryadhaSkeleton from './RehatMaryadhaSkeleton';

const Stub = () => <RehatMaryadhaSkeleton />;

interface Chapter {
  chapterID: number;
  chapterName: string;
  chapterContent: string;
}

interface ChaptersResponse {
  chapters: Chapter[];
}

const languageLinks = [
  { id: 'en', label: 'English', href: `${ROUTES.REHAT_MARYADA}/en`, as: Link },
  { id: 'pb', label: 'Punjabi', href: `${ROUTES.REHAT_MARYADA}/pb`, as: Link },
];

const INTRO_COPY =
  'The Sikh Rehat Maryada is a code of conduct for Sikhs. This document was preceded by the Gurdwaras Act of 1925, which laid down the definition of a Sikh. In 1915 and later in 1931, attempts were made to create a modern standard rehat ("code"). In 1950 the current Sikh Rehat Maryada was produced based upon the work of Sikh scholars, seeking to better standardise Sikh practices throughout the international community.';

const RehatMaryadha = () => {
  const pathname = usePathname();
  const getRehatId = () => (getTrailingParameter() === 'pb' ? 2 : 1);
  // Open chapters by id — controlled so Expand all / Collapse all work.
  const [openIds, setOpenIds] = useState<Set<number>>(new Set());
  const [rehatId, setRehatId] = useState(getRehatId());

  const toggleChapter = (id: number) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const url = `${process.env.API_URL}/rehats/${rehatId}/chapters`;

  useEffect(() => {
    pageView(ROUTES.REHAT_MARYADA);
    setRehatId(getRehatId());
  }, [pathname]);

  const activeLangId = rehatId === 2 ? 'pb' : 'en';

  return (
    <PageLoader url={url}>
      {({ data, loading }) =>
        loading ? (
          <Stub />
        ) : (
          <div className="maryada">
            <section className="maryada-hero">
                <div className="maryada-hero__media">
                  <img
                    src="/assets/images/rehat-maryada.png"
                    width="240"
                    height="240"
                    alt="Sikh Rehat Maryadha"
                  />
                </div>
                <div className="maryada-hero__body">
                  <p className="maryada-hero__eyebrow">Code of Conduct</p>
                  <h1 className="maryada-hero__title">Sikh Rehat Maryadha</h1>
                  <div className="maryada-hero__lang">
                    <span className="maryada-hero__lang-label">Available in</span>
                    <FatehLinkBar
                      links={languageLinks}
                      activeId={activeLangId}
                      onChange={(id) =>
                        trackEvent(ACTIONS.REHAT_LANGUAGE_CHANGED, {
                          language: id,
                          rehat_id: id === 'pb' ? 2 : 1,
                        })
                      }
                    />
                  </div>
                </div>
              </section>

              <section className="maryada-intro">
                <h2 className="maryada-section-title">Introduction</h2>
                <p>{INTRO_COPY}</p>
              </section>

              <section className="maryada-chapters">
                <div className="maryada-chapters__header">
                  <div className="maryada-chapters__heading">
                    <h2 className="maryada-section-title">Chapters</h2>
                    <span className="maryada-chapters__count">
                      {data.chapters.length}
                    </span>
                  </div>
                  <div className="maryada-chapters__actions">
                    <PrimaryButton
                      variant="muted"
                      size="sm"
                      onClick={() => {
                        trackEvent(ACTIONS.REHAT_EXPAND_ALL, {});
                        setOpenIds(
                          new Set(
                            (data as ChaptersResponse).chapters.map(
                              (c) => c.chapterID,
                            ),
                          ),
                        );
                      }}
                      leftIcon={<Icon name="chevron-down-solid" className="sui-icon--sm" />}
                    >
                      Expand all
                    </PrimaryButton>
                    <PrimaryButton
                      variant="muted"
                      size="sm"
                      onClick={() => {
                        trackEvent(ACTIONS.REHAT_COLLAPSE_ALL, {});
                        setOpenIds(new Set());
                      }}
                      leftIcon={<Icon name="chevron-up" className="sui-icon--sm" />}
                    >
                      Collapse all
                    </PrimaryButton>
                  </div>
                </div>
                <Accordion className="maryada-chapters__list">
                  {(data as ChaptersResponse).chapters.map((chapter: Chapter, idx: number) => (
                    <AccordionItem
                      key={chapter.chapterID}
                      open={openIds.has(chapter.chapterID)}
                      onToggle={() => {
                        trackEvent(ACTIONS.REHAT_CHAPTER_TOGGLED, {
                          chapter_id: chapter.chapterID,
                          state: openIds.has(chapter.chapterID) ? 'close' : 'open',
                        });
                        toggleChapter(chapter.chapterID);
                      }}
                      headerLabel={chapter.chapterName}
                      title={
                        <span className="maryada-chapter-title">
                          <span className="maryada-chapter-title__badge">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="maryada-chapter-title__text">
                            {chapter.chapterName}
                          </span>
                        </span>
                      }
                    >
                      <div>{parse(chapter.chapterContent)}</div>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
          </div>
        )
      }
    </PageLoader>
  );
};

export default RehatMaryadha;
