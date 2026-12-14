import { Link } from "react-router-dom";
import { IMG } from "../../config/images";

const NotFound = () => (
  <div className="page flex items-center justify-center px-4">
    <div className="text-center py-16">
      <img src={IMG.notFound} alt="" className="mx-auto w-full max-w-sm" />
      <h1 className="page-title mt-6">That page is out of play</h1>
      <p className="page-sub mx-auto">The link may be old or mistyped. Let&apos;s get you back on the pitch.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn--primary">Go home</Link>
        <Link to="/arenas" className="btn btn--quiet">Find an arena</Link>
      </div>
    </div>
  </div>
);

export default NotFound;
