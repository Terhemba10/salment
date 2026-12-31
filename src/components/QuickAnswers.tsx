"use client";
import { CalendarCheck, Package, Wallet, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { answerQuestion, Question, QUESTIONS, questionsFor } from "@/lib/quick";
import { useData, useDetails } from "@/lib/store";

const ICONS = { owed: Wallet, today: CalendarCheck, sold: TrendingUp, stock: Package };
const MOST = 10;

export default function QuickAnswers() {
  const data = useData();
  const details = useDetails();
  const [asked, setAsked] = useState<Question | null>(null);
  if (!data) return null;
  const answer = asked && answerQuestion(data, details, asked);
  return (
    <section aria-label="Quick questions">
      <div className="quick">
        {questionsFor(details).map((q) => {
          const Icon = ICONS[q];
          return (
            <button key={q} aria-pressed={q === asked} onClick={() => setAsked(q === asked ? null : q)}>
              <Icon aria-hidden />
              <span>{QUESTIONS[q]}</span>
            </button>
          );
        })}
      </div>
      {answer && (
        <div className="card answer" role="status">
          <p>
            <strong>{answer.summary}</strong>
          </p>
          {answer.lines.length > 0 && (
            <ul>
              {answer.lines.slice(0, MOST).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
              {answer.lines.length > MOST && <li>…and {answer.lines.length - MOST} more</li>}
            </ul>
          )}
          <Link href={answer.href}>{answer.link}</Link>
        </div>
      )}
    </section>
  );
}
