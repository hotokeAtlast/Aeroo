import { useState, type FormEvent } from 'react';
import { RefreshCw, Send } from 'lucide-react';
import {
  formatHourLabel,
  MODE_SPECS,
  type CityProfile,
  type FamilyMember,
  type MemberBudgetSummary,
  type PlannedActivity,
} from '../lib/exposureEngine';

interface BriefData {
  headline: string;
  routineSwaps: {
    memberName: string;
    action: string;
    budgetImpact: string;
    whyItWorks: string;
  }[];
  indoorHacks: {
    title: string;
    estimatedCost: string;
    directImpact: string;
    howToDoIt: string;
  }[];
  sustainableAlternatives: {
    title: string;
    emissionsImpact: string;
    personalBenefit: string;
  }[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface SmogCoachViewProps {
  city: CityProfile;
  smogMode: 'severe' | 'live';
  hourlyPm25: number[];
  hourlyPm10: number[];
  currentPm25: number;
  currentPm10: number;
  cleanWindow: { startHour: number; avgPm25: number };
  members: FamilyMember[];
  selectedMember: FamilyMember;
  summariesByMember: Record<string, MemberBudgetSummary>;
  activities: PlannedActivity[];
  brief: BriefData | null;
  onBriefGenerated: (brief: BriefData) => void;
}

export function SmogCoachView({
  city,
  smogMode,
  hourlyPm25,
  hourlyPm10,
  currentPm25,
  currentPm10,
  cleanWindow,
  members,
  selectedMember,
  summariesByMember,
  activities,
  brief,
  onBriefGenerated,
}: SmogCoachViewProps) {
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const buildHouseholdContext = () => ({
    cityName: city.name,
    region: city.region,
    smogMode: smogMode === 'live' ? 'Live India PM2.5 & PM10 Feed' : 'Severe Winter Inversion Simulation',
    currentPm25: Math.round(currentPm25),
    currentPm10: Math.round(currentPm10),
    peakPm25: Math.round(Math.max(...hourlyPm25, 0)),
    peakPm10: Math.round(Math.max(...hourlyPm10, 0)),
    cleanWindowHour: cleanWindow.startHour,
    cleanWindowPm25: Math.round(cleanWindow.avgPm25),
    selectedMemberName: selectedMember.name,
    familySummaries: members.map((m) => {
      const s = summariesByMember[m.id];
      const memberActs = activities
        .filter((a) => a.memberId === m.id)
        .map((a) => ({
          title: a.title,
          time: formatHourLabel(a.startHour),
          durationHours: a.durationHours,
          environment: MODE_SPECS[a.mode].shortLabel,
          mask: a.mask,
        }));
      return {
        name: m.name,
        age: m.age,
        role: m.roleLabel,
        budgetUsedPct: s?.usedPct ?? 0,
        status: s?.statusLabel ?? 'Within budget',
        doseUg: s?.totalDoseUg ?? 0,
        dailyCapUg: m.dailyBudgetUg,
        co2Kg: s?.totalCo2Kg ?? 0,
        activities: memberActs,
      };
    }),
  });

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const res = await fetch('/api/assistant/brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildHouseholdContext()),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate winter smog brief.');
      }
      onBriefGenerated(data.brief);
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : 'Unable to reach AI Smog Coach.');
    } finally {
      setBriefLoading(false);
    }
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || chatLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages,
          context: buildHouseholdContext(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to get a response from the Smog Coach.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to connect to AI Smog Coach.');
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const starterPrompts = [
    `How do we bring ${selectedMember.name} under 100% exposure budget without disrupting school or work?`,
    `What low-cost indoor air quality hacks will cut evening smog most in ${city.name}?`,
    `Compare gas frying vs induction cooking on our household PM2.5 budget and emissions.`,
    `Suggest a low-emission weekday routine for our whole family during this winter inversion.`,
  ];

  return (
    <div className="space-y-6">
      {/* Structured Daily Action Brief */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              AI Winter Smog Action Brief
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Tailored to {city.name}, {city.region} (PM2.5 {Math.round(currentPm25)} · PM10 {Math.round(currentPm10)} µg/m³) and your household&apos;s live exposure budget across {members.length} members.
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateBrief}
            disabled={briefLoading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${briefLoading ? 'animate-spin' : ''}`} />
            {briefLoading ? 'Analyzing Schedule...' : brief ? 'Refresh Brief' : 'Generate Daily Brief'}
          </button>
        </div>

        {briefError && (
          <div role="alert" className="mt-4 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {briefError}
          </div>
        )}

        {briefLoading && (
          <div className="mt-5 space-y-4 animate-pulse" aria-label="Generating personalized smog brief">
            <div className="h-5 bg-slate-200 rounded w-3/4" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
              <div className="h-36 bg-slate-100 rounded-lg" />
              <div className="h-36 bg-slate-100 rounded-lg" />
              <div className="h-36 bg-slate-100 rounded-lg" />
            </div>
          </div>
        )}

        {!briefLoading && !brief && !briefError && (
          <div className="py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Ready to evaluate your family&apos;s daily PM2.5 ledger
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-lg mx-auto">
              Generate a personalized action brief citing each family member&apos;s exact exposure budget, low-cost indoor air quality hacks, and sustainable low-emission routines for {city.name}.
            </p>
          </div>
        )}

        {!briefLoading && brief && (
          <div className="mt-5 space-y-6">
            <p className="text-base font-medium text-slate-900 leading-relaxed">
              {brief.headline}
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
              {/* Column 1: Routine Swaps */}
              <div>
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  01. Routine Timing &amp; Swaps
                </h2>
                <ul className="space-y-4">
                  {brief.routineSwaps.map((item, idx) => (
                    <li key={idx} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="text-xs text-slate-500">
                        {item.memberName} · <span className="font-mono text-teal-800 font-medium">{item.budgetImpact}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-0.5">{item.action}</div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.whyItWorks}</p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 2: Indoor Air Quality Hacks */}
              <div className="lg:border-l lg:border-slate-200 lg:pl-6">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  02. Indoor Air Quality Hacks
                </h2>
                <ul className="space-y-4">
                  {brief.indoorHacks.map((hack, idx) => (
                    <li key={idx} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="text-xs text-slate-500 font-mono">
                        {hack.estimatedCost} · <span className="text-teal-800 font-medium">{hack.directImpact}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900 mt-0.5">{hack.title}</div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{hack.howToDoIt}</p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Column 3: Sustainable Alternatives */}
              <div className="lg:border-l lg:border-slate-200 lg:pl-6">
                <h2 className="text-sm font-semibold text-slate-900 mb-3">
                  03. Low-Emission Alternatives
                </h2>
                <ul className="space-y-4">
                  {brief.sustainableAlternatives.map((alt, idx) => (
                    <li key={idx} className="pb-3 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <div className="text-sm font-medium text-slate-900">{alt.title}</div>
                      <p className="text-xs text-teal-800 font-medium mt-1">{alt.emissionsImpact}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{alt.personalBenefit}</p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Interactive Grounded Smog Coach Chat */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Ask Aeroo Smog Coach
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every reply reads your family&apos;s current PM2.5 budgets, schedules, and {city.name}&apos;s hourly smog profile
          </p>
        </div>

        {/* Starter Prompts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mb-5">
          {starterPrompts.map((promptText, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => sendQuestion(promptText)}
              disabled={chatLoading}
              className="text-left px-3.5 py-2.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 hover:text-slate-900 transition-colors disabled:opacity-60"
            >
              {promptText}
            </button>
          ))}
        </div>

        {/* Conversation Thread */}
        {messages.length > 0 && (
          <div className="space-y-4 mb-5 pt-4 border-t border-slate-200 max-h-[420px] overflow-y-auto pr-1">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <span className="text-xs text-slate-400 mb-1">
                  {msg.role === 'user' ? 'Your Household' : 'Aeroo Coach'}
                </span>
                <div
                  className={`max-w-3xl rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="text-xs text-slate-500">Coach is calculating exposure impacts...</div>
            )}
          </div>
        )}

        {chatError && (
          <div role="alert" className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {chatError}
          </div>
        )}

        <form onSubmit={handleChatSubmit} className="flex items-center gap-3">
          <label htmlFor="coach-chat-input" className="sr-only">
            Ask a question about your family&apos;s PM2.5 exposure budget
          </label>
          <input
            id="coach-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about school pickup timing, DIY air purifiers, masks, or clean cooking..."
            className="flex-1 px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700"
          />
          <button
            type="submit"
            disabled={chatLoading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            Ask
          </button>
        </form>
      </section>
    </div>
  );
}
