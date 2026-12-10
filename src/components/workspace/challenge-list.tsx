"use client";

import { Icon, type IconName } from "@/components/icons";
import type { ChallengeSummary } from "@/lib/queries";
import { statusLabels, type Status } from "@/lib/types";

const statusIcons: Record<Status, IconName> = {
  unreviewed: "circle",
  reviewing: "clock",
  reviewed: "check",
  passed: "archive",
};

export function ChallengeList({
  items,
  selectedId,
  emptyMessage,
  pendingByChallenge = {},
  onSelect,
  onToggleList,
  onShowAll,
}: {
  items: ChallengeSummary[];
  selectedId: string;
  emptyMessage: string;
  pendingByChallenge: Record<string, number>;
  onSelect: (id: string) => void;
  onToggleList: (id: string, field: "longlisted" | "shortlisted") => void;
  onShowAll: () => void;
}) {
  return (
    <section className="challenge-pane mobile-visible" aria-label="Challenge list">
      <div className="list-heading">
        <span>
          {items.length} {items.length === 1 ? "challenge" : "challenges"}
        </span>
        <span>ENTERPRISE / CHALLENGE</span>
      </div>
      <div className="challenge-list" id="challenge-list">
        {items.length ? (
          items.map((challenge) => (
            <div className={`challenge-row ${challenge.id === selectedId ? "selected" : ""}`} key={challenge.id}>
              <button
                className="challenge-select"
                type="button"
                aria-current={challenge.id === selectedId ? "true" : undefined}
                onClick={() => onSelect(challenge.id)}
              >
                <span className="row-meta">
                  <strong>{challenge.code}</strong>
                  <span>·</span>
                  <span>{challenge.sector}</span>
                </span>
                <span className="row-title">{challenge.title}</span>
                <span className="row-question">{challenge.question}</span>
                <span className="row-bottom">
                  <span className={`status-pill ${challenge.status}`}>
                    <Icon name={statusIcons[challenge.status]} />
                    {statusLabels[challenge.status]}
                  </span>
                  {challenge.tags.slice(0, 2).map((tag) => (
                    <span className="row-tag" key={tag}>
                      {tag}
                    </span>
                  ))}
                  {challenge.tags.length > 2 ? <span className="row-tag">+{challenge.tags.length - 2}</span> : null}
                  {pendingByChallenge?.[challenge.id] ? (
                    <span className="row-tag proposed">
                      {pendingByChallenge[challenge.id]} proposed
                    </span>
                  ) : null}
                </span>
              </button>
              <div className="row-list-actions">
                <button
                  className={`row-list-button ${challenge.longlisted ? "on" : ""}`}
                  type="button"
                  aria-pressed={challenge.longlisted}
                  title={challenge.longlisted ? "Remove flag from longlist" : "Flag for longlist"}
                  aria-label={`${challenge.longlisted ? "Remove flag from longlist" : "Flag for longlist"}: ${challenge.title}`}
                  onClick={() => onToggleList(challenge.id, "longlisted")}
                >
                  <Icon name="flag" />
                </button>
                <button
                  className={`row-list-button ${challenge.shortlisted ? "on" : ""}`}
                  type="button"
                  aria-pressed={challenge.shortlisted}
                  title={challenge.shortlisted ? "Remove from shortlist" : "Add to shortlist"}
                  aria-label={`${challenge.shortlisted ? "Remove from shortlist" : "Add to shortlist"}: ${challenge.title}`}
                  onClick={() => onToggleList(challenge.id, "shortlisted")}
                >
                  <Icon name="bookmark" />
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty-list">
            <strong>No challenges here.</strong>
            {emptyMessage}
            <br />
            <button className="text-button" type="button" onClick={onShowAll}>
              Show all challenges
            </button>
          </div>
        )}
      </div>
      <div className="list-footer">Source saved on 28 Nov 2026</div>
    </section>
  );
}
