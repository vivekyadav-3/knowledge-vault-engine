import JobForm from "./components/JobForm";
import JobTable from "./components/JobTable";

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-100 p-8">
      <div className="max-w-5xl mx-auto">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">TaskFlow Background Jobs</h1>
          <p className="text-gray-600 mt-2">Submit tasks to the distributed queue and watch them process asynchronously.</p>
        </header>
        
        <JobForm />
        
        <div className="mb-4">
          <h2 className="text-xl font-semibold text-gray-800">Jobs Dashboard</h2>
        </div>
        
        <JobTable />
      </div>
    </main>
  );
}
