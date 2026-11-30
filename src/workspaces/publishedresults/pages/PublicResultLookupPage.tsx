import React, { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Search,
  Award,
  Building2,
  ArrowLeft,
  FileCheck2,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import { Spinner } from '../../../components/motion/Spinner.js';
import { apiErrorMessage } from '../../../utils/api-error.js';
import { resultsApi } from '../../../services/endpoints/results.api.js';
import { findSchoolBySlug, formatPublishedDate } from '../data/directory.js';
import { clearResultSession, saveResultSession } from '../data/result-session.js';
import { usePublicDirectory } from '../hooks/usePublicResults.js';

export const PublicResultLookupPage: React.FC = () => {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const directory = usePublicDirectory();
  const schools = directory.data ?? [];

  const school = findSchoolBySlug(schools, schoolSlug);
  const yearParam = searchParams.get('year');
  const typeParam = searchParams.get('type');
  const examParam = searchParams.get('exam');
  const classParam = searchParams.get('class');
  const hasSelection = Boolean(typeParam && yearParam);

  // An exam/overall card opens the form; the class is selected inside it.
  const groupEntries = school
    ? school.entries.filter(
        (entry) =>
          entry.type === typeParam &&
          entry.academicYearId === yearParam &&
          (entry.type === 'EXAM' ? entry.examinationId === examParam : true),
      )
    : [];
  const activeEntry = groupEntries.find((entry) => entry.classId === classParam) ?? groupEntries[0];

  const [rollNumber, setRollNumber] = useState('');
  const [dob, setDob] = useState('');
  const [pin, setPin] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClassChange = (classId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('class', classId);
    setSearchParams(next, { replace: true });
    setError(null);
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!school || !activeEntry) return;

    setSearching(true);
    setError(null);
    clearResultSession();

    try {
      const lookupInput = {
        schoolId: school.id,
        academicYearId: activeEntry.academicYearId,
        resultType: activeEntry.type,
        ...(activeEntry.type === 'EXAM' && activeEntry.examinationId
          ? { examinationId: activeEntry.examinationId }
          : {}),
        classId: activeEntry.classId,
        rollNumber: rollNumber.trim(),
        dateOfBirth: dob,
        ...(activeEntry.requiresPin && pin.trim() ? { pin: pin.trim() } : {}),
      };
      const data = await resultsApi.publicLookup(lookupInput);

      const session = {
        school,
        entry: activeEntry,
        result: data.result,
        student: data.student,
        lookupInput,
        downloadExpiresAt: data.downloadExpiresAt,
      };
      saveResultSession(session);
      navigate(`/publishedresults/${school.slug}/result`, { state: session });
    } catch (err) {
      setError(apiErrorMessage(err, "We couldn't find a published result matching these details."));
    } finally {
      setSearching(false);
    }
  };

  if (directory.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-md items-center justify-center gap-2 rounded-2xl border border-[#E2E8F0] bg-white p-10 text-sm text-[#64748B]">
        <Spinner />
        Loading published results…
      </div>
    );
  }

  if (!school) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-50 text-[#64748B] flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A] mt-3">School not found</h1>
          <p className="text-xs text-[#64748B] mt-1">
            This school is not registered in the published results directory.
          </p>
          <Link
            to="/publishedresults"
            className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Browse published results
          </Link>
        </div>
      </div>
    );
  }

  if (school.entries.length === 0) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-slate-50 text-[#64748B] flex items-center justify-center">
            <Award className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A] mt-3">No published results yet</h1>
          <p className="text-xs text-[#64748B] mt-1">
            {school.name} has not released any result snapshots for public lookup.
          </p>
          <Link
            to="/publishedresults"
            className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            Browse published results
          </Link>
        </div>
      </div>
    );
  }

  if (!hasSelection) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A] mt-3">Choose a published result</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Select an examination or overall result for {school.name} to open its lookup form.
          </p>
          <Link
            to={`/publishedresults/school/${school.slug}`}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#115E59]"
          >
            View school results
            <ArrowLeft className="w-4 h-4 rotate-180" />
          </Link>
        </div>
      </div>
    );
  }

  if (!activeEntry) {
    return (
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-8 text-center">
          <div className="w-12 h-12 mx-auto rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-[#0F172A] mt-3">Result unavailable</h1>
          <p className="text-xs text-[#64748B] mt-1">
            This publication is no longer available for lookup. Choose another published result
            from the directory.
          </p>
          <Link
            to={`/publishedresults/school/${school.slug}`}
            className="inline-flex items-center gap-1.5 mt-5 text-sm font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            View school results
          </Link>
        </div>
      </div>
    );
  }

  const EntryIcon = activeEntry.type === 'EXAM' ? FileCheck2 : BarChart3;

  return (
    <div className="w-full max-w-lg mx-auto space-y-4">
      <Link
        to={`/publishedresults/school/${school.slug}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F766E] transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        {school.name} results
      </Link>

      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-[#0F766E] flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-[#0F172A]">Official Result Lookup</h2>
            <p className="text-xs text-[#64748B]">
              Enter the details your school asks for. Only the active published snapshot is returned.
            </p>
          </div>
        </div>

        <div className="mb-5 rounded-xl border border-teal-200 bg-teal-50/60 p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#0F766E]">
              <EntryIcon className="w-3.5 h-3.5" />
              {activeEntry.type === 'EXAM' ? 'Examination Result' : 'Overall Result'}
            </span>
            {activeEntry.requiresPin && (
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                PIN required
              </span>
            )}
          </div>
          <div className="text-sm font-bold text-[#0F172A]">{activeEntry.title}</div>
          <div className="text-xs text-[#475569]">
            {school.name} &middot; {activeEntry.academicYearName}
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B] pt-0.5">
            <span>Published {formatPublishedDate(activeEntry.publishedAt)}</span>
            <Link
              to={`/publishedresults/school/${school.slug}`}
              className="font-semibold text-[#0F766E] hover:underline shrink-0"
            >
              Change result
            </Link>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-lg" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleLookup} className="space-y-4">
          <div>
            <label
              htmlFor="result-class"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1"
            >
              Class
            </label>
            <select
              id="result-class"
              value={activeEntry.classId}
              onChange={(e) => handleClassChange(e.target.value)}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            >
              {groupEntries.map((entry) => (
                <option key={entry.id} value={entry.classId}>
                  {entry.className}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="result-roll"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1"
            >
              Roll Number
            </label>
            <input
              id="result-roll"
              type="text"
              required
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. 101 or A-12"
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div>
            <label
              htmlFor="result-dob"
              className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1"
            >
              Date of Birth
            </label>
            <input
              id="result-dob"
              type="date"
              required
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          {activeEntry.requiresPin && (
            <div>
              <label
                htmlFor="result-pin"
                className="block text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1"
              >
                Result PIN
              </label>
              <input
                id="result-pin"
                type="password"
                required
                autoComplete="off"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter the PIN issued by your school"
                className="w-full px-3 py-2 border border-[#CBD5E1] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={searching}
            className="w-full py-2.5 bg-[#0F766E] hover:bg-[#115E59] text-white rounded-lg font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {searching ? <Spinner /> : <Search className="w-4 h-4" />}
            <span>{searching ? 'Verifying Records...' : 'View Official Result'}</span>
          </button>
        </form>

        <p className="mt-4 flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-[11px] leading-5 text-[#64748B]">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F766E]" />
          <span>
            Live, editable marks are never shown here. If a detail does not match, contact the
            school that published the result — only the school can change the record.
          </span>
        </p>
      </div>
    </div>
  );
};
