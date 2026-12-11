import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { useAuth } from '../../context/AuthContext';
import { ProgressBar } from '../../components/ProgressBar';
import { 
  CalendarDays, 
  Target, 
  Save
} from 'lucide-react';

const MONTHS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export const MonthlyActionPlan = () => {
  const { isMember } = useAuth();
  const navigate = useNavigate();
  const alumniTargetRef = useRef(null);
  const eventsTargetRef = useRef(null);

  const [month, setMonth] = useState(9);
  const [year, setYear] = useState(2026);
  const [plan, setPlan] = useState(null);
  const [targetInput, setTargetInput] = useState(0);
  const [targetEventsInput, setTargetEventsInput] = useState(0);
  const [savingTarget, setSavingTarget] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchActionPlan = async () => {
    try {
      setLoading(true);
      const res = await axiosClient.get('/action-plans', {
        params: { month, year }
      });
      if (res.data.success && res.data.plans.length > 0) {
        const currentPlan = res.data.plans[0];
        setPlan(currentPlan);
        setTargetInput(currentPlan.target_members || 0);
        setTargetEventsInput(currentPlan.target_events || 0);
      } else {
        setPlan(null);
        setTargetInput(0);
        setTargetEventsInput(0);
      }
    } catch (err) {
      console.error('Error fetching action plan:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActionPlan();
  }, [month, year]);

  const handleSaveTarget = async (e) => {
    e.preventDefault();
    try {
      setSavingTarget(true);
      await axiosClient.post('/action-plans', {
        month,
        year,
        target_members: Number(targetInput),
        target_events: Number(targetEventsInput)
      });
      fetchActionPlan();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update targets');
    } finally {
      setSavingTarget(false);
    }
  };

  const currentMonthName = MONTHS.find(m => m.value === Number(month))?.label || 'Selected Month';

  return (
    <div className="p-6 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Monthly Action Plan & Target Planner
          </h1>
        </div>

        {/* Month & Year Selector */}
        <div className="flex items-center gap-3">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="px-3.5 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#0F172A] shadow-sm focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
          >
            {MONTHS.map((m) => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="px-3.5 py-2 bg-white border border-[#CBD5E1] rounded-xl text-xs font-bold text-[#0F172A] shadow-sm focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
          >
            <option value={2025}>2025</option>
            <option value={2026}>2026</option>
            <option value={2027}>2027</option>
          </select>
        </div>
      </div>

      {/* Target Management Card */}
      <div className="bg-white rounded-3xl border border-[#CBD5E1] p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#7C3AED] bg-[#EDE9FE] px-2.5 py-1 rounded-full border border-[#DDD6FE]">
              Monthly Activity & Target Planner
            </span>
            <h2 className="text-xl font-extrabold text-slate-900 mt-1.5">
              {currentMonthName} {year} Action Plan Goals
            </h2>
          </div>

          {/* Form to update targets (Coordinators Only) */}
          {!isMember ? (
            <form onSubmit={handleSaveTarget} className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 bg-slate-50 border border-[#CBD5E1] rounded-xl px-3 py-1.5">
                <label className="text-xs font-bold text-slate-500">Alumni Target:</label>
                <input
                  ref={alumniTargetRef}
                  type="number"
                  min="0"
                  max="500"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-16 bg-white border border-[#CBD5E1] rounded-lg px-2 py-1 text-center text-sm font-extrabold text-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
                  title="Alumni recruitment target for this month"
                />
              </div>

              <div className="flex items-center gap-2 bg-slate-50 border border-[#CBD5E1] rounded-xl px-3 py-1.5">
                <label className="text-xs font-bold text-slate-500">Events Target:</label>
                <input
                  ref={eventsTargetRef}
                  type="number"
                  min="0"
                  max="100"
                  value={targetEventsInput}
                  onChange={(e) => setTargetEventsInput(e.target.value)}
                  className="w-16 bg-white border border-[#CBD5E1] rounded-lg px-2 py-1 text-center text-sm font-extrabold text-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
                  title="Target number of events to conduct this month"
                />
              </div>

              <button
                type="submit"
                disabled={savingTarget}
                className="px-4 py-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white rounded-xl text-xs font-bold shadow-sm shadow-[#7C3AED]/20 transition-colors flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingTarget ? 'Saving...' : 'Save Targets'}</span>
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-[#EDE9FE] border border-[#DDD6FE] rounded-2xl px-4 py-2 text-[#7C3AED]">
                <Target className="w-4 h-4 text-[#7C3AED]" />
                <span className="text-xs font-bold">Alumni Goal: {plan?.target_members || 0}</span>
              </div>
              <div className="flex items-center gap-2 bg-purple-50 border border-purple-200 rounded-2xl px-4 py-2 text-[#7C3AED]">
                <CalendarDays className="w-4 h-4 text-[#7C3AED]" />
                <span className="text-xs font-bold">Events Goal: {plan?.target_events || 0}</span>
              </div>
            </div>
          )}
        </div>

        {/* Dual Progress Display: Alumni & Events */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Alumni Progress */}
          <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                Alumni Goal Progress
              </span>
              <span className="text-xs font-extrabold text-[#7C3AED]">
                {plan?.approved_members || 0} Added / {plan?.target_members || 0} Target
              </span>
            </div>
            <ProgressBar
              current={plan?.approved_members || 0}
              target={plan?.target_members || 0}
              size="md"
              unit="new members"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
              <button
                type="button"
                onClick={() => navigate('/coordinator/members?type=alumni&status=approved')}
                title="View all approved alumni members"
                className="bg-purple-50/70 hover:bg-purple-100/80 p-2 rounded-xl border border-purple-100 hover:border-[#7C3AED]/40 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-[#7C3AED]">Actual Alumni</p>
                <p className="text-base font-extrabold text-[#7C3AED]">{(plan?.existing_alumni_count || 0) + (plan?.approved_members || 0)}</p>
                <p className="text-[9px] text-purple-600">verified</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isMember && alumniTargetRef.current) {
                    alumniTargetRef.current.focus();
                    alumniTargetRef.current.select();
                  } else {
                    navigate('/coordinator/members?type=alumni');
                  }
                }}
                title={!isMember ? 'Click to edit Alumni Target' : 'View alumni members'}
                className="bg-white hover:bg-purple-50/60 p-2 rounded-xl border border-slate-200/60 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-slate-400 group-hover:text-[#7C3AED]">Target Goal</p>
                <p className="text-base font-extrabold text-slate-900">{plan?.target_members || 0}</p>
                <p className="text-[9px] text-slate-400">target</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(`/coordinator/members?type=alumni&status=approved&enrollment=new&month=${month}&year=${year}`)
                }
                title={`View new alumni added in ${currentMonthName} ${year}`}
                className="bg-emerald-50 hover:bg-emerald-100/80 p-2 rounded-xl border border-emerald-100 hover:border-emerald-300 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-emerald-700">New Added</p>
                <p className="text-base font-extrabold text-[#16A34A]">{plan?.approved_members || 0}</p>
                <p className="text-[9px] text-emerald-600">this month</p>
              </button>
              <button
                type="button"
                onClick={() =>
                  navigate(`/coordinator/members?type=alumni&status=pending&month=${month}&year=${year}`)
                }
                title={`View pending alumni requests in ${currentMonthName} ${year}`}
                className="bg-amber-50 hover:bg-amber-100/80 p-2 rounded-xl border border-amber-100 hover:border-amber-300 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-amber-700">Pending</p>
                <p className="text-base font-extrabold text-amber-700">{plan?.pending_members || 0}</p>
                <p className="text-[9px] text-amber-600">review</p>
              </button>
            </div>
          </div>

          {/* Events Progress */}
          <div className="p-4 bg-slate-50/70 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wide">
                Events Completion Progress
              </span>
              <span className="text-xs font-extrabold text-[#7C3AED]">
                {plan?.events?.filter(e => e.status === 'COMPLETED').length || 0} Completed / {plan?.target_events || 0} Target
              </span>
            </div>
            <ProgressBar
              current={plan?.events?.filter(e => e.status === 'COMPLETED').length || 0}
              target={plan?.target_events || 0}
              size="md"
              unit="events"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-1">
              <button
                type="button"
                onClick={() => navigate('/coordinator/events?status=COMPLETED')}
                title="View all completed club events"
                className="bg-emerald-50/70 hover:bg-emerald-100/80 p-2 rounded-xl border border-emerald-100 hover:border-emerald-300 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-[#16A34A]">Completed</p>
                <p className="text-base font-extrabold text-[#16A34A]">{(plan?.existing_events_completed_count || 0) + (plan?.events?.filter(e => e.status === 'COMPLETED').length || 0)}</p>
                <p className="text-[9px] text-emerald-600">actual total</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!isMember && eventsTargetRef.current) {
                    eventsTargetRef.current.focus();
                    eventsTargetRef.current.select();
                  } else {
                    navigate(`/coordinator/events?month=${month}&year=${year}`);
                  }
                }}
                title={!isMember ? 'Click to edit Events Target' : `View events in ${currentMonthName} ${year}`}
                className="bg-white hover:bg-purple-50/60 p-2 rounded-xl border border-slate-200/60 hover:border-purple-200 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-slate-400 group-hover:text-[#7C3AED]">Target Events</p>
                <p className="text-base font-extrabold text-slate-900">{plan?.target_events || 0}</p>
                <p className="text-[9px] text-slate-400">target</p>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/coordinator/events?status=COMPLETED&month=${month}&year=${year}`)}
                title={`View completed events in ${currentMonthName} ${year}`}
                className="bg-purple-50/70 hover:bg-purple-100/80 p-2 rounded-xl border border-purple-100 hover:border-[#7C3AED]/40 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-[#7C3AED]">Completed</p>
                <p className="text-base font-extrabold text-[#7C3AED]">{plan?.events?.filter(e => e.status === 'COMPLETED').length || 0}</p>
                <p className="text-[9px] text-purple-600">this month</p>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/coordinator/events?status=PLANNED&month=${month}&year=${year}`)}
                title={`View planned events in ${currentMonthName} ${year}`}
                className="bg-sky-50 hover:bg-sky-100/80 p-2 rounded-xl border border-sky-100 hover:border-sky-300 transition-all cursor-pointer group"
              >
                <p className="text-[10px] font-bold uppercase text-sky-700">Planned</p>
                <p className="text-base font-extrabold text-sky-700">{plan?.events?.filter(e => e.status === 'PLANNED').length || 0}</p>
                <p className="text-[9px] text-sky-600">planned</p>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
