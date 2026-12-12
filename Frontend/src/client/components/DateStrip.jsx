import PropTypes from "prop-types";
import { addDays, format } from "date-fns";

const ymd = (d) => format(d, "yyyy-MM-dd");

// Row of the next N days as buttons, plus a calendar for any later date.
const DateStrip = ({ value, onChange, days = 14 }) => {
  const today = new Date();
  const options = Array.from({ length: days }, (_, i) => addDays(today, i));
  const inStrip = options.some((d) => ymd(d) === value);

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1" role="listbox" aria-label="Choose a date">
        {options.map((d, i) => {
          const key = ymd(d);
          const active = key === value;
          return (
            <button
              type="button"
              key={key}
              role="option"
              aria-selected={active}
              data-testid={`date-${key}`}
              onClick={() => onChange(key)}
              className={`shrink-0 w-[72px] rounded-xl border px-2 py-2 text-center transition-all ${
                active
                  ? "bg-blue-700 border-blue-400 text-white shadow-lg shadow-blue-900/50"
                  : "bg-black/40 border-blue-900/50 text-gray-300 hover:border-blue-500"
              }`}
            >
              <span className="block text-[11px] uppercase tracking-wide opacity-80">
                {i === 0 ? "Today" : i === 1 ? "Tmrw" : format(d, "EEE")}
              </span>
              <span className="block text-xl font-bold leading-tight">{format(d, "d")}</span>
              <span className="block text-[11px] opacity-80">{format(d, "MMM")}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex items-center gap-3">
        <label htmlFor="other-date" className="text-sm text-gray-400">
          Or pick another date:
        </label>
        <input
          id="other-date"
          data-testid="other-date"
          type="date"
          min={ymd(today)}
          value={!inStrip && value ? value : ""}
          onChange={(e) => e.target.value && onChange(e.target.value)}
          onClick={(e) => e.currentTarget.showPicker?.()}
          className="bg-black/50 border border-blue-900/50 rounded-lg px-3 py-2 text-white [color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
    </div>
  );
};

DateStrip.propTypes = {
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  days: PropTypes.number,
};

export default DateStrip;
