import PropTypes from "prop-types";

// Shows progress through a short task. People finish tasks more often when they can see
// how far they are (goal-gradient effect) and what is left.
const Stepper = ({ steps, current }) => (
  <ol className="flex items-center gap-2 sm:gap-3 text-sm" aria-label="Progress">
    {steps.map((label, i) => {
      const done = i < current;
      const on = i === current;
      return (
        <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={on ? "step" : undefined}>
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${
              done ? "bg-emerald-600 text-white" : on ? "bg-blue-600 text-white ring-2 ring-blue-300/40" : "bg-slate-700 text-gray-300"
            }`}
          >
            {done ? "✓" : i + 1}
          </span>
          <span className={`${on ? "text-white font-semibold" : "text-gray-300"} hidden sm:inline`}>{label}</span>
          {i < steps.length - 1 && <span className="h-px w-5 sm:w-8 bg-slate-600" aria-hidden />}
        </li>
      );
    })}
  </ol>
);

Stepper.propTypes = { steps: PropTypes.arrayOf(PropTypes.string).isRequired, current: PropTypes.number.isRequired };
export default Stepper;
