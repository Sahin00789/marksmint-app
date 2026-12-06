import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Printer, Search, Square, SquareCheck, UserRound, X } from 'lucide-react';
import { scaleIn } from '../../../components/motion/animations.js';
import type { SchoolClass, StudentListItem } from '../../../types/domain.js';
import { sortClassNames, sortIdCardStudents, studentInitials } from './id-card.utils.js';

export type IdCardSelectionScope = 'school' | 'class';

export interface IdCardSelectionModalProps {
  open: boolean;
  onClose: () => void;
  students: readonly StudentListItem[];
  classes: readonly SchoolClass[];
  /** School level shows every class; class level only shows the class chosen on the page. */
  scope: IdCardSelectionScope;
  scopeLabel?: string | null;
  academicYearName?: string | null;
  onPreview: (students: StudentListItem[], label: string) => void;
}

export function IdCardSelectionModal({
  open,
  onClose,
  students,
  classes,
  scope,
  scopeLabel,
  academicYearName,
  onPreview,
}: IdCardSelectionModalProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectedClasses, setSelectedClasses] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');

  const availableClassNames = useMemo(
    () => sortClassNames(students.map((student) => student.className), classes),
    [students, classes],
  );

  useEffect(() => {
    if (!open) return;
    setSelectedClasses(new Set());
    // Class level is a single class, so preselect it; school level starts empty.
    setSelectedIds(scope === 'class' ? new Set(students.map((student) => student.id)) : new Set());
    setSearchTerm('');
  }, [open, scope, students]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  const filteredStudents = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return sortIdCardStudents(
      students.filter((student) => {
        const matchesClass =
          scope === 'class' ||
          selectedClasses.size === 0 ||
          (student.className ? selectedClasses.has(student.className) : false);
        const matchesSearch =
          !needle ||
          student.fullName.toLowerCase().includes(needle) ||
          (student.rollNumber ?? '').toLowerCase().includes(needle);
        return matchesClass && matchesSearch;
      }),
      classes,
    );
  }, [students, classes, scope, selectedClasses, searchTerm]);

  const selectedStudentsData = useMemo(
    () => sortIdCardStudents(students.filter((student) => selectedIds.has(student.id)), classes),
    [students, classes, selectedIds],
  );

  const allFilteredSelected =
    filteredStudents.length > 0 && filteredStudents.every((student) => selectedIds.has(student.id));
  const allClassesSelected =
    availableClassNames.length > 0 && selectedClasses.size === availableClassNames.length;

  const scopeText = useMemo(() => {
    if (scope === 'class') return scopeLabel?.trim() || 'Selected class';
    if (selectedClasses.size === 0) return 'Whole school';
    if (selectedClasses.size === 1) return Array.from(selectedClasses)[0]!;
    return `${selectedClasses.size} Classes`;
  }, [scope, scopeLabel, selectedClasses]);

  const toggleStudent = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllStudents = () => {
    setSelectedIds((current) => {
      const allSelected =
        filteredStudents.length > 0 && filteredStudents.every((student) => current.has(student.id));
      const next = new Set(current);
      filteredStudents.forEach((student) => {
        if (allSelected) next.delete(student.id);
        else next.add(student.id);
      });
      return next;
    });
  };

  const toggleClass = (className: string) => {
    setSelectedClasses((current) => {
      const next = new Set(current);
      if (next.has(className)) next.delete(className);
      else next.add(className);
      return next;
    });
  };

  const toggleAllClasses = () => {
    setSelectedClasses((current) =>
      current.size === availableClassNames.length ? new Set() : new Set(availableClassNames),
    );
  };

  const handlePreview = () => {
    if (selectedStudentsData.length === 0) return;
    onPreview(selectedStudentsData, scopeText);
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4">
          <motion.button
            type="button"
            aria-label="Close dialog"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`Select students for ${scope === 'school' ? 'school level' : 'class level'} ID cards`}
            variants={scaleIn}
            initial="initial"
            animate="animate"
            exit="exit"
            className="relative z-10 flex h-[96dvh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-[92dvh] sm:rounded-3xl dark:bg-gray-900"
          >
            {/* Header */}
            <div className="flex flex-col gap-3 border-b border-gray-200 bg-white px-4 py-3 sm:gap-4 sm:px-8 sm:py-6 dark:border-gray-800 dark:bg-gray-900">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                <div className="min-w-0 pr-10 sm:pr-0">
                  <h3 className="truncate text-lg font-black tracking-tight text-gray-900 sm:text-2xl dark:text-white">
                    {scope === 'school' ? 'School Level' : 'Class Level'} · Select Students
                  </h3>
                  <p className="mt-0.5 text-xs font-medium text-gray-500 sm:mt-1 sm:text-sm dark:text-gray-400">
                    {scopeText} • {selectedIds.size} selected
                    {academicYearName ? ` • ${academicYearName}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
                  <button
                    type="button"
                    disabled={selectedStudentsData.length === 0}
                    onClick={handlePreview}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-lg transition-all hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none sm:px-5 sm:py-2.5 sm:text-base"
                  >
                    <Printer className="h-4 w-4" /> Preview Print
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close"
                    className="absolute right-3 top-3 rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-900 sm:static sm:p-3 dark:hover:bg-gray-800 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Class toggle section — only relevant when printing the whole school */}
              {scope === 'school' && (
                <div className="flex flex-col gap-2 sm:gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-bold text-gray-700 sm:text-sm dark:text-gray-300">Filter by class</h4>
                    <button
                      type="button"
                      onClick={toggleAllClasses}
                      className="flex items-center gap-2 rounded-xl bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600 transition-all hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:hover:bg-gray-700"
                    >
                      {allClassesSelected ? (
                        <SquareCheck className="h-3.5 w-3.5 text-indigo-600" />
                      ) : (
                        <Square className="h-3.5 w-3.5" />
                      )}
                      {allClassesSelected ? 'Clear filters' : 'All classes'}
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5 sm:gap-2">
                    {availableClassNames.map((className) => {
                      const active = selectedClasses.has(className);
                      return (
                        <button
                          key={className}
                          type="button"
                          onClick={() => toggleClass(className)}
                          aria-pressed={active}
                          className={`rounded-lg border-2 px-2.5 py-1 text-xs font-bold transition-all sm:rounded-xl sm:px-4 sm:py-2 sm:text-sm ${
                            active
                              ? 'border-indigo-500 bg-indigo-100 text-indigo-700 shadow-md dark:border-indigo-500 dark:bg-indigo-900/40 dark:text-indigo-400'
                              : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-400 dark:hover:border-gray-600'
                          }`}
                        >
                          {active ? (
                            <SquareCheck className="mr-1.5 inline h-3 w-3 text-indigo-600 sm:mr-2 sm:h-3.5 sm:w-3.5" />
                          ) : (
                            <Square className="mr-1.5 inline h-3 w-3 sm:mr-2 sm:h-3.5 sm:w-3.5" />
                          )}
                          {className}
                        </button>
                      );
                    })}
                    {availableClassNames.length === 0 && (
                      <span className="text-xs text-gray-400 dark:text-gray-500">
                        No students with class placement yet.
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <label className="group relative w-full flex-1">
                  <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 transition-colors group-focus-within:text-indigo-500" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(event) => setSearchTerm(event.target.value)}
                    placeholder="Search by name or roll..."
                    aria-label="Search students"
                    className="w-full rounded-xl border-none bg-gray-50 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none transition-all focus:ring-2 focus:ring-indigo-500 sm:rounded-2xl sm:py-3 sm:pl-11 dark:bg-gray-800 dark:text-white"
                  />
                </label>
                <button
                  type="button"
                  onClick={toggleAllStudents}
                  disabled={filteredStudents.length === 0}
                  className="flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-bold text-gray-700 transition-all hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50 sm:rounded-2xl sm:px-5 sm:py-3 sm:text-base dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  {allFilteredSelected ? (
                    <SquareCheck className="h-4 w-4 text-indigo-600" />
                  ) : (
                    <Square className="h-4 w-4" />
                  )}
                  {allFilteredSelected ? 'Deselect All' : `Select All (${filteredStudents.length})`}
                </button>
              </div>
            </div>

            {/* List area */}
            <div className="flex-1 overflow-auto bg-gray-50 p-2.5 sm:p-6 dark:bg-gray-950/40">
              {filteredStudents.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                  <UserRound className="h-7 w-7 text-gray-400" />
                  <p className="text-sm font-semibold text-gray-500 dark:text-gray-400">
                    No students match this filter.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                  {filteredStudents.map((student) => {
                    const selected = selectedIds.has(student.id);
                    return (
                      <button
                        key={student.id}
                        type="button"
                        onClick={() => toggleStudent(student.id)}
                        aria-pressed={selected}
                        className={`group relative min-w-0 rounded-2xl border-2 p-2.5 text-left transition-all sm:rounded-3xl sm:p-4 ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50 shadow-md shadow-indigo-100 dark:border-indigo-500 dark:bg-indigo-900/20 dark:shadow-none'
                            : 'border-transparent bg-white shadow-sm hover:border-gray-200 dark:bg-gray-800 dark:hover:border-gray-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-4">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-100 shadow-sm sm:h-14 sm:w-14 sm:rounded-2xl dark:bg-gray-700">
                            <span className="text-sm font-black text-indigo-600 sm:text-lg dark:text-indigo-400">
                              {studentInitials(student.fullName)}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <h4 className="mb-0.5 truncate text-sm font-black text-gray-900 sm:mb-1 dark:text-white">
                              {student.fullName}
                            </h4>
                            <div className="flex flex-wrap gap-1.5 sm:gap-2">
                              <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-black uppercase text-gray-500 sm:rounded-md sm:px-2 dark:bg-gray-700 dark:text-gray-400">
                                Roll {student.rollNumber ?? '—'}
                              </span>
                              <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-black uppercase text-indigo-600 sm:rounded-md sm:px-2 dark:bg-indigo-900/40 dark:text-indigo-400">
                                {student.className ?? 'Unplaced'}
                              </span>
                            </div>
                          </div>
                          <div
                            className={`shrink-0 transition-transform duration-200 ${
                              selected ? 'scale-110' : 'scale-100'
                            }`}
                          >
                            {selected ? (
                              <SquareCheck className="h-5 w-5 text-indigo-600 sm:h-6 sm:w-6" />
                            ) : (
                              <Square className="h-5 w-5 text-gray-300 sm:h-6 sm:w-6 dark:text-gray-600" />
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
