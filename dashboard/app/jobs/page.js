import JobTable from "../components/JobTable";

export default function JobsPage() {
  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">All Jobs</h1>
        </header>
        
        <JobTable />
      </div>
    </main>
  );
}
