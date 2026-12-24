import mockData from '../data/mockData.json';

const ClientsStrip = () => (
  <section className="py-14 bg-canvas" aria-labelledby="who-title">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 text-center">
      <h2 id="who-title" className="text-xl font-semibold text-ink">Who it&apos;s for</h2>
      <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 mt-4 text-muted">
        {mockData.clients.map((client) => <li key={client}>{client}</li>)}
      </ul>
    </div>
  </section>
);

export default ClientsStrip;
