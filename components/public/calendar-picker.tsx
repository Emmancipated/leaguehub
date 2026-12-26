// "use client";

// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";

// type CalendarPickerProps = {
//   value?: Date | null;
//   onChange?: (date: Date | null) => void;
//   placeholder?: string;
//   className?: string;
// };

// const MONTHS = [
//   "January",
//   "February",
//   "March",
//   "April",
//   "May",
//   "June",
//   "July",
//   "August",
//   "September",
//   "October",
//   "November",
//   "December",
// ];

// const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// export function CalendarPicker({
//   value,
//   onChange,
//   placeholder = "Select date",
//   className,
// }: CalendarPickerProps) {
//   const [open, setOpen] = useState(false);
//   const [viewDate, setViewDate] = useState(
//     value ? new Date(value) : new Date(),
//   );
//   const buttonRef = useRef<HTMLButtonElement>(null);
//   const panelRef = useRef<HTMLDivElement>(null);

//   const selectedDate = useMemo(() => (value ? new Date(value) : null), [value]);

//   const year = viewDate.getFullYear();
//   const month = viewDate.getMonth();

//   const firstDayOfMonth = new Date(year, month, 1).getDay();
//   const daysInMonth = new Date(year, month + 1, 0).getDate();

//   // Add this inside CalendarPicker, right below your state declarations
//   useEffect(() => {
//     if (value) {
//       setViewDate(new Date(value));
//     }
//   }, [value]);

//   const days = useMemo(() => {
//     const dates: (Date | null)[] = [];

//     for (let i = 0; i < firstDayOfMonth; i++) {
//       dates.push(null);
//     }

//     for (let d = 1; d <= daysInMonth; d++) {
//       dates.push(new Date(year, month, d));
//     }

//     return dates;
//   }, [year, month, firstDayOfMonth, daysInMonth]);

//   const isSameDay = (a: Date, b: Date) =>
//     a.getFullYear() === b.getFullYear() &&
//     a.getMonth() === b.getMonth() &&
//     a.getDate() === b.getDate();

//   const isSelected = useCallback(
//     (date: Date) => (selectedDate ? isSameDay(date, selectedDate) : false),
//     [selectedDate],
//   );

//   const isToday = (date: Date) => {
//     const today = new Date();
//     return isSameDay(date, today);
//   };

//   const handleDayClick = (date: Date) => {
//     setOpen(false);
//     onChange?.(date);
//   };

//   const handlePrev = () => {
//     setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
//   };

//   const handleNext = () => {
//     setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
//   };

//   const formatMonthYear = () => `${MONTHS[month]} ${year}`;

//   const formatValue = (date: Date | null) => {
//     if (!date) return placeholder;
//     return date.toLocaleDateString(undefined, {
//       month: "short",
//       day: "numeric",
//       year: "numeric",
//     });
//   };

//   // Close when clicking outside
//   useEffect(() => {
//     function handleClickOutside(event: MouseEvent) {
//       if (
//         open &&
//         buttonRef.current &&
//         !buttonRef.current.contains(event.target as Node) &&
//         panelRef.current &&
//         !panelRef.current.contains(event.target as Node)
//       ) {
//         setOpen(false);
//       }
//     }

//     document.addEventListener("mousedown", handleClickOutside);
//     return () => document.removeEventListener("mousedown", handleClickOutside);
//   }, [open]);

//   return (
//     <div className={`relative inline-block ${className ?? ""}`}>
//       <button
//         ref={buttonRef}
//         type="button"
//         onClick={() => setOpen((o) => !o)}
//         className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
//         aria-haspopup="dialog"
//         aria-expanded={open}
//       >
//         <Calendar className="h-4 w-4 text-slate-500" />
//         <span>{formatValue(selectedDate)}</span>
//       </button>

//       {open && (
//         <div
//           ref={panelRef}
//           className="absolute z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-lg p-3"
//         >
//           <div className="flex items-center justify-between mb-3">
//             <button
//               type="button"
//               onClick={handlePrev}
//               className="p-1.5 hover:bg-slate-100 rounded"
//             >
//               <ChevronLeft className="h-4 w-4 text-slate-600" />
//             </button>

//             <span className="text-sm font-medium text-slate-900">
//               {formatMonthYear()}
//             </span>

//             <button
//               type="button"
//               onClick={handleNext}
//               className="p-1.5 hover:bg-slate-100 rounded"
//             >
//               <ChevronRight className="h-4 w-4 text-slate-600" />
//             </button>
//           </div>

//           <div className="grid grid-cols-7 gap-1 text-xs">
//             {WEEKDAYS.map((day) => (
//               <div key={day} className="text-center text-slate-500 font-medium">
//                 {day}
//               </div>
//             ))}
//           </div>

//           <div className="grid grid-cols-7 gap-0.5">
//             {days.map((date, index) => (
//               <div
//                 key={index}
//                 className="aspect-square flex items-center justify-center rounded-lg text-sm transition-colors"
//               >
//                 {date ? (
//                   <button
//                     type="button"
//                     onClick={() => handleDayClick(date)}
//                     // className={`w-full h-full rounded-lg text-slate-700 hover:bg-slate-100 ${
//                     //   isSelected(date) ? "bg-emerald-600 text-white" : ""
//                     // } ${isToday(date) && !isSelected(date) ? "ring-1 ring-emerald-500" : ""}`}
//                     className={`w-full h-full rounded-lg ${
//                       isSelected(date)
//                         ? "bg-blue-500 text-white hover:bg-blue-600" // matches your screenshot's blue
//                         : "text-slate-700 hover:bg-slate-100"
//                     } ${isToday(date) && !isSelected(date) ? "ring-1 ring-blue-500" : ""}`}
//                   >
//                     {date.getDate()}
//                   </button>
//                 ) : (
//                   <div className="w-full h-full" />
//                 )}
//               </div>
//             ))}
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type CalendarPickerProps = {
  value?: Date | null;
  onChange?: (date: Date | null) => void;
  placeholder?: string;
  className?: string;
  /** Shows only the square calendar icon trigger (useful for DateStripBar) */
  iconOnly?: boolean;
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function CalendarPicker({
  value,
  onChange,
  placeholder = "Select date",
  className,
  iconOnly = false,
}: CalendarPickerProps) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(
    value ? new Date(value) : new Date(),
  );
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const selectedDate = useMemo(() => (value ? new Date(value) : null), [value]);


  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days = useMemo(() => {
    const dates: (Date | null)[] = [];
    for (let i = 0; i < firstDayOfMonth; i++) {
      dates.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      dates.push(new Date(year, month, d));
    }
    return dates;
  }, [year, month, firstDayOfMonth, daysInMonth]);

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  const isSelected = useCallback(
    (date: Date) => (selectedDate ? isSameDay(date, selectedDate) : false),
    [selectedDate],
  );

  const isToday = (date: Date) => isSameDay(date, new Date());

  const handleDayClick = (date: Date) => {
    setOpen(false);
    onChange?.(date);
  };

  const handlePrev = () => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  };

  const handleNext = () => {
    setViewDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  };

  const formatMonthYear = () => `${MONTHS[month]} ${year}`;

  const formatValue = (date: Date | null) => {
    if (!date) return placeholder;
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        open &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node) &&
        panelRef.current &&
        !panelRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  return (
    <div className={`relative inline-block ${className ?? ""}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={iconOnly ? formatValue(selectedDate) : undefined}
        className={
          iconOnly
            ? "flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5E7EB] text-slate-800 hover:bg-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            : "flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <CalendarDays
          className={iconOnly ? "h-5 w-5" : "h-4 w-4 text-slate-500"}
        />
        {!iconOnly && <span>{formatValue(selectedDate)}</span>}
      </button>

      {open && (
        <div
          ref={panelRef}
          className="absolute left-0 z-50 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
        >
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={handlePrev}
              className="rounded p-1.5 hover:bg-slate-100"
            >
              <ChevronLeft className="h-4 w-4 text-slate-600" />
            </button>

            <span className="text-sm font-medium text-slate-900">
              {formatMonthYear()}
            </span>

            <button
              type="button"
              onClick={handleNext}
              className="rounded p-1.5 hover:bg-slate-100"
            >
              <ChevronRight className="h-4 w-4 text-slate-600" />
            </button>
          </div>

          <div className="mb-1 grid grid-cols-7 gap-1 text-xs">
            {WEEKDAYS.map((day) => (
              <div key={day} className="text-center font-medium text-slate-500">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {days.map((date, index) => (
              <div
                key={index}
                className="flex aspect-square items-center justify-center rounded-lg text-sm"
              >
                {date ? (
                  <button
                    type="button"
                    onClick={() => handleDayClick(date)}
                    className={`h-full w-full rounded-lg transition-colors ${
                      isSelected(date)
                        ? "bg-blue-500 font-medium text-white hover:bg-blue-600"
                        : "text-slate-700 hover:bg-slate-100"
                    } ${
                      isToday(date) && !isSelected(date)
                        ? "ring-1 ring-blue-500"
                        : ""
                    }`}
                  >
                    {date.getDate()}
                  </button>
                ) : (
                  <div className="h-full w-full" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
