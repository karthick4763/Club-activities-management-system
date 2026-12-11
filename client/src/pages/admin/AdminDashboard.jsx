import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosClient from '../../api/axiosClient';
import { StatCard } from '../../components/StatCard';
import { ProgressBar } from '../../components/ProgressBar';
import { Pagination, paginateItems } from '../../components/Pagination';
import {
  Building2,
  Users,
  Award,
  Calendar,
  Filter
} from 'lucide-react';

const MONTHS = [
  { value: 'ALL', label: 'Whole Year' },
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
  { value: 12, label: 'December' }
];

export const AdminDashboard = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [allClubs, setAllClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState('ALL');
  const [year, setYear] = useState(2026);
  const [clubFilter, setClubFilter] = useState('ALL');
  const [summaryPage, setSummaryPage] = useState(1);
  const [summaryPageSize, setSummaryPageSize] = useState(10);

  useEffect(() => {
    const fetchClubsList = async () => {
      try {
        const res = await axiosClient.get('/clubs');
        if (res.data.success && res.data.clubs) {
          setAllClubs(res.data.clubs);
        }
      } catch (err) {
        console.error('Failed to load clubs list for dropdown:', err);
      }
    };
    fetchClubsList();
  }, []);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        const res = await axiosClient.get('/dashboard/admin', {
          params: {
            month,
            year,
            club_id: clubFilter
          }
        });
        if (res.data.success) {
          setData(res.data);
          if (res.data.all_clubs && res.data.all_clubs.length > 0) {
            setAllClubs(res.data.all_clubs);
          }
        }
      } catch (err) {
        console.error('Failed to load admin dashboard:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, [month, year, clubFilter]);

  useEffect(() => {
    setSummaryPage(1);
  }, [month, year, clubFilter]);

  const overall = data?.overallSummary || {};
  const overallClubs = overall.clubs || [];
  const currentMonthData = data?.currentMonthOverview || {};
  const currentMonthClubs = currentMonthData.clubs || [];
  const currentMonthNum = currentMonthData.month || new Date().getMonth() + 1;
  const currentMonthName =
    MONTHS.find((m) => Number(m.value) === Number(currentMonthNum))?.label ||
    new Date().toLocaleString('en-US', { month: 'long' });
  const currentYearNum = currentMonthData.year || new Date().getFullYear();

  const selectedPeriodLabel =
    MONTHS.find((m) => String(m.value) === String(month))?.label || 'Selected Period';

  const dropdownClubs =
    allClubs.length > 0 ? allClubs : data?.all_clubs || data?.clubPerformance || [];

  const clubPerformance = data?.clubPerformance || [];
  const {
    paginatedItems: paginatedClubPerformance,
    safePage: safeSummaryPage
  } = paginateItems(clubPerformance, summaryPage, summaryPageSize);

  const buildMembersFilterUrl = (clubId, opts = {}) => {
    const params = new URLSearchParams();
    if (clubId) params.set('club', String(clubId));
    params.set('type', opts.type || 'all');
    params.set('status', opts.status || 'all');
    if (opts.month !== undefined && opts.month !== 'ALL') params.set('month', String(opts.month));
    if (opts.year !== undefined && opts.year !== 'ALL') params.set('year', String(opts.year));
    if (opts.enrollment) params.set('enrollment', opts.enrollment);
    return `/admin/members?${params.toString()}`;
  };

  const buildReportsFilterUrl = (clubId, opts = {}) => {
    const params = new URLSearchParams();
    if (clubId) params.set('club', String(clubId));
    params.set('status', opts.status || 'all');
    if (opts.month !== undefined) params.set('month', String(opts.month));
    if (opts.year !== undefined) params.set('year', String(opts.year));
    return `/admin/reports?${params.toString()}`;
  };

  return (
    <div className="p-6 sm:p-8 space-y-8 max-w-7xl mx-auto">
      {/* 1. Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Club Overview
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Overall performance across all clubs and current month activity tracking
          </p>
        </div>
      </div>

      {/* 2. Overall Club Overview (All Clubs Combined + Club-wise Contribution) */}
      <section className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <StatCard
            title="Total Clubs"
            value={overall.total_clubs ?? 0}
            subtitle="Active college club containers"
            icon={Building2}
            color="purple"
            clickable={true}
            onClick={() => navigate('/admin/clubs')}
          />
          <StatCard
            title="Total Members"
            value={overall.total_members ?? 0}
            subtitle={`${overall.student_members ?? 0} Students • ${overall.actual_alumni ?? 0} Alumni`}
            icon={Users}
            color="purple"
            clickable={true}
            onClick={() => navigate('/members?type=all&status=all')}
          />
          <StatCard
            title="Total Events Completed"
            value={overall.total_events_completed ?? 0}
            subtitle="Completed across all clubs"
            icon={Award}
            color="emerald"
            badge="Completed"
            clickable={true}
            onClick={() => navigate('/events-reports?status=completed&month=ALL&year=ALL')}
          />
        </div>

        {/* Club-wise Overall Contribution */}
        {overallClubs.length > 0 && (
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]"></span>
                <h2 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Club-Wise Overall Contribution
                </h2>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                All-time totals per club
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
              {overallClubs.map((club) => {
                const totalOverallContribution =
                  (overall.actual_alumni || 0) + (overall.total_events_completed || 0);
                const clubContribution =
                  (club.actual_alumni || 0) + (club.events_completed || 0);
                const contributionShare =
                  totalOverallContribution > 0
                    ? Math.round((clubContribution / totalOverallContribution) * 100)
                    : 0;

                return (
                  <div
                    key={club.club_id}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3 hover:border-[#7C3AED]/40 hover:bg-white transition-all"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {club.club_name}
                        </h3>
                        <span
                          title={`Contribution share based on Alumni (${club.actual_alumni}) + Events Completed (${club.events_completed})`}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-[#7C3AED] border border-purple-200 shrink-0"
                        >
                          {contributionShare}%
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            buildMembersFilterUrl(club.club_id, {
                              type: 'all',
                              status: 'approved'
                            })
                          )
                        }
                        title={`View all members in ${club.club_name}`}
                        className="text-left p-1.5 rounded-xl hover:bg-purple-50 transition-colors cursor-pointer group"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-[#7C3AED]">
                          Members
                        </p>
                        <p className="text-base font-extrabold text-[#7C3AED] mt-0.5">
                          {club.total_members}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            buildMembersFilterUrl(club.club_id, {
                              type: 'alumni',
                              status: 'approved'
                            })
                          )
                        }
                        title={`View alumni in ${club.club_name}`}
                        className="text-left p-1.5 rounded-xl hover:bg-purple-50 transition-colors cursor-pointer group"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-[#7C3AED]">
                          Alumni
                        </p>
                        <p className="text-base font-extrabold text-[#7C3AED] mt-0.5">
                          {club.actual_alumni}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          navigate(
                            buildReportsFilterUrl(club.club_id, {
                              status: 'completed',
                              month: 'ALL',
                              year: 'ALL'
                            })
                          )
                        }
                        title={`View completed events in ${club.club_name}`}
                        className="text-left p-1.5 rounded-xl hover:bg-emerald-50 transition-colors cursor-pointer group"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-[#16A34A]">
                          Event
                        </p>
                        <p className="text-base font-extrabold text-[#16A34A] mt-0.5">
                          {club.events_completed}
                        </p>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 3. Current Month – Club Activities Overview */}
      <section className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-[#7C3AED]">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                Current Month – Club Performance
              </h2>
              <p className="text-xs text-slate-500">
                Monthly action plan targets and event completion across every club
              </p>
            </div>
          </div>
          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-[#7C3AED] border border-purple-200 self-start sm:self-auto">
            {currentMonthName} {currentYearNum}
          </span>
        </div>

        {currentMonthClubs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 font-medium">
            {loading ? 'Loading current month club activities...' : 'No clubs found.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
            {currentMonthClubs.map((club) => {
              const membersAdded = Number(club.members_added) || 0;
              const targetMembers = Number(club.target_members) || 0;
              const eventsCompleted = Number(club.events_completed) || 0;
              const targetEvents = Number(club.target_events) || 0;

              const totalTarget = targetMembers + targetEvents;
              const totalAchieved =
                (targetMembers > 0 ? Math.min(membersAdded, targetMembers) : 0) +
                (targetEvents > 0 ? Math.min(eventsCompleted, targetEvents) : 0);
              const bothTargetsMet =
                (targetMembers === 0 || membersAdded >= targetMembers) &&
                (targetEvents === 0 || eventsCompleted >= targetEvents);

              const combinedProgress =
                totalTarget > 0
                  ? bothTargetsMet
                    ? 100
                    : Math.min(99, Math.round((totalAchieved / totalTarget) * 100))
                  : membersAdded > 0 || eventsCompleted > 0
                  ? 100
                  : 0;

              return (
                <div
                  key={club.club_id}
                  className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 flex flex-col justify-between gap-3 hover:border-[#7C3AED]/40 hover:bg-white transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {club.club_name}
                      </h3>
                      <span
                        title={`Combined target progress: ${totalAchieved}/${totalTarget} (${membersAdded}/${targetMembers} members, ${eventsCompleted}/${targetEvents} events)`}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                          combinedProgress >= 100
                            ? 'bg-emerald-50 text-[#16A34A] border-emerald-200'
                            : 'bg-purple-50 text-[#7C3AED] border-purple-200'
                        }`}
                      >
                        {combinedProgress}%
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/70">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          buildMembersFilterUrl(club.club_id, {
                            type: 'alumni',
                            status: 'approved',
                            month: currentMonthNum,
                            year: currentYearNum,
                            enrollment: 'new'
                          })
                        )
                      }
                      title={`View ${club.club_name} members added in ${currentMonthName} ${currentYearNum}`}
                      className="text-left p-2 rounded-xl bg-white/80 hover:bg-purple-50 border border-slate-200/60 hover:border-purple-200 transition-all cursor-pointer group"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-[#7C3AED]">
                        Members
                      </p>
                      <p className="text-sm font-extrabold text-[#7C3AED] mt-0.5">
                        {club.members_added ?? 0}{' '}
                        <span className="text-slate-400 font-semibold text-xs">
                          / {club.target_members ?? 0}
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          buildReportsFilterUrl(club.club_id, {
                            status: 'completed',
                            month: currentMonthNum,
                            year: currentYearNum
                          })
                        )
                      }
                      title={`View ${club.club_name} completed events in ${currentMonthName} ${currentYearNum}`}
                      className="text-left p-2 rounded-xl bg-white/80 hover:bg-emerald-50 border border-slate-200/60 hover:border-emerald-200 transition-all cursor-pointer group"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-[#16A34A]">
                        Event
                      </p>
                      <p className="text-sm font-extrabold text-[#16A34A] mt-0.5">
                        {club.events_completed ?? 0}{' '}
                        <span className="text-slate-400 font-semibold text-xs">
                          / {club.target_events ?? 0}
                        </span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          buildMembersFilterUrl(club.club_id, {
                            type: 'alumni',
                            status: 'pending',
                            month: currentMonthNum,
                            year: currentYearNum
                          })
                        )
                      }
                      title={`View ${club.club_name} pending members in ${currentMonthName} ${currentYearNum}`}
                      className="text-left p-2 rounded-xl bg-white/80 hover:bg-amber-50 border border-slate-200/60 hover:border-amber-200 transition-all cursor-pointer group"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-amber-700 leading-tight">
                        Pending Members
                      </p>
                      <p
                        className={`text-sm font-extrabold mt-0.5 ${
                          club.pending_members > 0 ? 'text-amber-600' : 'text-slate-400'
                        }`}
                      >
                        {club.pending_members ?? 0}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          buildReportsFilterUrl(club.club_id, {
                            status: 'planned',
                            month: currentMonthNum,
                            year: currentYearNum
                          })
                        )
                      }
                      title={`View ${club.club_name} planned events in ${currentMonthName} ${currentYearNum}`}
                      className="text-left p-2 rounded-xl bg-white/80 hover:bg-sky-50 border border-slate-200/60 hover:border-sky-200 transition-all cursor-pointer group"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 group-hover:text-sky-700 leading-tight">
                        Planned Event
                      </p>
                      <p
                        className={`text-sm font-extrabold mt-0.5 ${
                          (club.planned_events ?? 0) > 0 ? 'text-sky-600' : 'text-slate-400'
                        }`}
                      >
                        {club.planned_events ?? 0}
                      </p>
                    </button>
                  </div>

                  <div
                    className="pt-1"
                    title={`Combined progress: ${combinedProgress}% (${membersAdded}/${targetMembers} members, ${eventsCompleted}/${targetEvents} events)`}
                  >
                    <ProgressBar
                      current={totalAchieved}
                      target={totalTarget}
                      percent={combinedProgress}
                      size="md"
                      showLabel={true}
                      showCount={false}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Dashboard Filters & 5. Club Target Performance Summary */}
      <section className="space-y-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0F172A]">
              <Filter className="w-4 h-4 text-[#7C3AED]" />
              <span>Dashboard Filter Controls</span>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              {loading ? 'Updating summary...' : 'Filters apply to Club Target Performance Summary'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Month Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Month</label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Year Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Year</label>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
              >
                <option value="ALL">All Years</option>
                <option value="2025">2025</option>
                <option value="2026">2026</option>
                <option value="2027">2027</option>
              </select>
            </div>

            {/* Club Selector */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Club Filter</label>
              <select
                value={clubFilter}
                onChange={(e) => setClubFilter(e.target.value)}
                className="w-full px-3 py-2.5 bg-white border border-[#CBD5E1] rounded-xl text-xs font-semibold text-[#0F172A] focus:ring-2 focus:ring-[#7C3AED]/20 focus:border-[#7C3AED]"
              >
                <option value="ALL">All Clubs</option>
                {dropdownClubs.map((c) => (
                  <option key={c.id || c.club_id} value={c.id || c.club_id}>
                    {c.club_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 5. Club Target Performance Summary */}
        <div
          id="club-target-summary"
          className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden"
        >
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Club Target Performance Summary • {selectedPeriodLabel} {year === 'ALL' ? '' : year}
              </h2>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-500 font-bold uppercase tracking-wider">
                  <th className="py-3 px-6">Club Name</th>
                  <th className="py-3 px-4 text-center">Total Members</th>
                  <th className="py-3 px-4 text-center">Students</th>
                  <th className="py-3 px-4 text-center bg-slate-100/70 text-slate-700">
                    Existing Baseline
                  </th>
                  <th className="py-3 px-4 text-center bg-purple-50/40 text-[#7C3AED]">
                    Actual Alumni
                  </th>
                  <th className="py-3 px-4 text-center bg-purple-50/40 text-[#7C3AED]">
                    Alumni Target
                  </th>
                  <th className="py-3 px-4 text-center">Pending Review</th>
                  <th className="py-3 px-6 min-w-[160px]">Alumni Progress</th>
                  <th className="py-3 px-4 text-center">Completed Events</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clubPerformance.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-400 font-medium">
                      No club data matches the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedClubPerformance.map((club) => (
                    <tr key={club.club_id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6 font-bold text-slate-900 text-sm">
                        {club.club_name}
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-slate-800 text-sm">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              buildMembersFilterUrl(club.club_id, {
                                type: 'all',
                                status: 'approved',
                                month,
                                year
                              })
                            )
                          }
                          className="hover:text-[#7C3AED] hover:underline cursor-pointer"
                        >
                          {club.total_members}
                        </button>
                      </td>
                      <td className="py-4 px-4 text-center font-semibold text-slate-600">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              buildMembersFilterUrl(club.club_id, {
                                type: 'students',
                                status: 'approved',
                                month,
                                year
                              })
                            )
                          }
                          className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#16A34A] font-bold text-[11px] border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                        >
                          {club.student_members || 0}
                        </button>
                      </td>
                      <td className="py-4 px-4 text-center font-semibold text-slate-600 bg-slate-50/50">
                        <div className="text-[11px] font-bold text-slate-700">
                          {club.existing_alumni_count || 0} Alumni
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {club.existing_events_completed_count || 0} Events
                        </div>
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-[#16A34A] text-sm bg-purple-50/20">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              buildMembersFilterUrl(club.club_id, {
                                type: 'alumni',
                                status: 'approved',
                                month,
                                year
                              })
                            )
                          }
                          className="hover:underline cursor-pointer"
                        >
                          <div>{club.actual_alumni}</div>
                          <div className="text-[10px] text-slate-400 font-normal">
                            ({club.existing_alumni_count || 0}b + {club.portal_approved_alumni || 0}p)
                          </div>
                        </button>
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-[#7C3AED] text-sm bg-purple-50/20">
                        {club.target_members}
                      </td>
                      <td className="py-4 px-4 text-center">
                        {club.pending_members > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              navigate(
                                buildMembersFilterUrl(club.club_id, {
                                  type: 'alumni',
                                  status: 'pending',
                                  month,
                                  year
                                })
                              )
                            }
                            className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px] hover:bg-amber-200 cursor-pointer"
                          >
                            {club.pending_members} Pending
                          </button>
                        ) : (
                          <span className="text-slate-400 font-medium">0</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <ProgressBar
                          current={club.portal_approved_alumni}
                          target={club.target_members}
                          size="md"
                          unit="new members"
                        />
                      </td>
                      <td className="py-4 px-4 text-center font-bold text-slate-700">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              buildReportsFilterUrl(club.club_id, {
                                status: 'completed',
                                month,
                                year
                              })
                            )
                          }
                          className="hover:underline cursor-pointer"
                        >
                          <span className="text-[#16A34A]">{club.actual_completed_events}</span> /{' '}
                          {club.target_events ?? 0}
                          <div className="text-[10px] text-slate-400 font-normal">
                            ({club.existing_events_completed_count || 0}b +{' '}
                            {club.portal_completed_events || 0}p)
                          </div>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <Pagination
            currentPage={safeSummaryPage}
            totalItems={clubPerformance.length}
            pageSize={summaryPageSize}
            onPageChange={setSummaryPage}
            onPageSizeChange={(size) => {
              setSummaryPageSize(size);
              setSummaryPage(1);
            }}
            itemLabel="clubs"
          />
        </div>
      </section>
    </div>
  );
};
