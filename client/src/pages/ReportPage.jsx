import { Link, useParams } from 'react-router';
import { useLoad } from '../api.js';
import { formatDate } from '../labels.js';
import Report from '../components/Report.jsx';
import { Loaded, PageHead } from '../components/ui.jsx';

export default function ReportPage() {
  const { id } = useParams();
  const state = useLoad(`/analyses/${id}`);
  return (
    <div className="stack">
      <Link to="/history">← History</Link>
      <Loaded state={state}>{(d) => (
        <>
          <PageHead title={d.result.products.map((p) => p.name).join(' + ')}>Checked on {formatDate(d.created_at)}. The report shows your products as they were that day.</PageHead>
          <Report result={d.result} />
        </>
      )}</Loaded>
    </div>
  );
}
