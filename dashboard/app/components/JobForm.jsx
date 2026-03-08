"use client";

import { useState } from "react";

export default function JobForm({ onJobCreated }) {
  const [url, setUrl] = useState("");
  const [type, setType] = useState("scrape");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch("http://localhost:5000/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // for now simple scrape job
        body: JSON.stringify({ type, url })
      });
      const data = await res.json();
      if (res.ok) {
        setUrl("");
        if (onJobCreated) onJobCreated(data);
      } else {
        alert("Failed to create job: " + (data.error || "Unknown error"));
      }
    } catch (error) {
      alert("Error: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md mb-8">
      <h2 className="text-xl font-semibold mb-4 text-gray-800">Submit New Job</h2>
      
      <div className="flex flex-col gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Job Type</label>
          <select 
            value={type} 
            onChange={(e) => setType(e.target.value)}
            className="w-full border border-gray-300 rounded-md p-2 text-black bg-white"
          >
            <option value="scrape">Scrape Website</option>
            <option value="resize_image">Resize Image</option>
            <option value="analyze_text">Analyze Text</option>
            <option value="generate_thumbnail">Generate Thumbnail</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Target URL</label>
          <input 
            type="url" 
            required 
            placeholder="e.g., https://wikipedia.org" 
            value={url} 
            onChange={(e) => setUrl(e.target.value)}
            className="w-full border border-gray-300 rounded-md p-2 text-black bg-white placeholder-gray-400"
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition disabled:opacity-50"
        >
          {loading ? "Submitting..." : "Submit Job"}
        </button>
      </div>
    </form>
  );
}
