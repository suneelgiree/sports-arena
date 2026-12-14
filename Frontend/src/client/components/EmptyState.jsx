import PropTypes from "prop-types";

// Every empty list says what is missing AND gives the one next step.
const EmptyState = ({ icon = "🏟️", image, title, text, action }) => (
  <div className="surface-pad text-center py-10 sm:py-14" role="status">
    {image ? <img src={image} alt="" className="mx-auto mb-4 w-44 sm:w-52" /> : <div className="text-4xl mb-3" aria-hidden>{icon}</div>}
    <h3 className="text-lg font-semibold text-white">{title}</h3>
    {text && <p className="mt-1 text-gray-300 max-w-md mx-auto">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

EmptyState.propTypes = { icon: PropTypes.string, image: PropTypes.string, title: PropTypes.string.isRequired, text: PropTypes.string, action: PropTypes.node };
export default EmptyState;
