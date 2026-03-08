"use client";

import { useEffect, useState } from "react";
import io from 'socket.io-client';

export default function JobTable() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);

  const fetchJobs = async () => {
    try {
      const res = await fetch("http://localhost:5000/jobs");
      if (res.ok) {
        const data = await res.json();
        setJobs(data);
      }
    } catch (err) {
      console.error("Failed to fetch jobs", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs(); // Still fetch all jobs initially
    
    // Connect to WebSocket Server for Real-Time Updates
    const socket = io('http://localhost:5000');
    
    socket.on('connect', () => {
      console.log('Connected to WebSockets! Long-polling disabled.');
    });

    socket.on('job-updated', (data) => {
      // Whenever a job finishes anywhere on the planet, instantly fetch the latest state
      // No more spamming the server every 2 seconds!
      console.log('Job updated via WebSocket trigger:', data);
      fetchJobs(); 
    });

    return () => socket.disconnect();
  }, []);

  if (loading) return <div className="text-center py-10">Loading jobs...</div>;

  return (
    <div className="bg-white rounded-lg shadow-md overflow-hidden">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
            <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Result snippet</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {jobs.length === 0 ? (
            <tr>
              <td colSpan="5" className="px-6 py-4 text-center text-gray-500">No jobs found</td>
            </tr>
          ) : (
            jobs.map((job) => (
              <tr key={job.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{job.id}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{job.type}</td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                    ${job.status === 'completed' ? 'bg-green-100 text-green-800' : 
                      job.status === 'processing' ? 'bg-yellow-100 text-yellow-800' : 
                      job.status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'}`}>
                    {job.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {new Date(job.created_at).toLocaleString()}
                </td>
                <td 
                  className="px-6 py-4 text-sm text-gray-500 max-w-xs truncate cursor-pointer hover:text-blue-600 hover:underline"
                  onClick={() => setSelectedJob(job)}
                  title="Click to view full result"
                >
                  {job.result ? JSON.stringify(job.result).substring(0, 50) + "..." : "-"}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* Details Modal */}
      {selectedJob && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b flex justify-between items-center bg-gray-50">
              <h3 className="text-lg font-semibold text-gray-900">
                Job #{selectedJob.id} Details ({selectedJob.type})
              </h3>
              <button 
                onClick={() => setSelectedJob(null)}
                className="text-gray-400 hover:text-gray-600 transition"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex-1">
              <div className="mb-4">
                <span className="font-semibold text-gray-700 mr-2">Status:</span>
                <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                    ${selectedJob.status === 'completed' ? 'bg-green-100 text-green-800' : 
                      selectedJob.status === 'processing' ? 'bg-yellow-100 text-yellow-800' : 
                      selectedJob.status === 'failed' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'}`}>
                    {selectedJob.status}
                </span>
              </div>
              <div className="mb-2">
                <span className="font-semibold text-gray-700">Result Data:</span>
              </div>
              <div className="bg-gray-900 rounded-md p-4 overflow-x-auto">
                <pre className="text-sm font-mono text-green-400 whitespace-pre-wrap word-wrap break-words">
                  {selectedJob.result ? JSON.stringify(selectedJob.result, null, 2) : "No result data available."}
                </pre>
              </div>
            </div>
            <div className="px-6 py-4 border-t bg-gray-50 flex justify-end">
              <button 
                onClick={() => setSelectedJob(null)}
                className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-medium py-2 px-4 rounded-md transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
