"use client";

import { useState, useEffect } from "react";
import { io } from "socket.io-client";

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [vaultItems, setVaultItems] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState(null);
  const [notification, setNotification] = useState("");
  const [playingId, setPlayingId] = useState(null);
  const [selectedArticle, setSelectedArticle] = useState(null);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  };

  const fetchVaultItems = async () => {
    try {
      const res = await fetch("http://localhost:5000/jobs");
      if (res.ok) {
        const jobs = await res.json();
        
        // Find all completed text analyzes
        const textJobs = jobs.filter(j => j.type === "analyze_text" && j.status === "completed" && j.result);
        
        // For each text job, try to find the thumbnail job that was submitted at the exact same time
        const combinedItems = textJobs.map(textJob => {
          const thumbnailJob = jobs.find(j => 
            j.type === "generate_thumbnail" && 
            j.status === "completed" && 
            j.result?.url === textJob.result?.url
          );

          return {
            id: textJob.id,
            textData: textJob.result,
            thumbnailData: thumbnailJob ? thumbnailJob.result : null,
            created: new Date(textJob.created_at).toLocaleDateString()
          };
        });

        setVaultItems(combinedItems.reverse()); // Show newest first
      }
    } catch (err) {
      console.error("Failed to connect to backend", err);
    }
  };

  useEffect(() => {
    // Initial fetch to load existing jobs
    fetchVaultItems();

    // Establish WebSocket Connection with the Backend
    const socket = io("http://localhost:5000");

    // Seamlessly re-fetch the jobs only when the backend broadcasts a global update
    socket.on('job-updated', (data) => {
      console.log('Real-time update received from task worker:', data);
      if (data.status === 'completed') {
        fetchVaultItems();
      }
      
      // Also catch if a job totally failed
      if (data.status === 'failed') {
        showNotification("⚠️ A pending article failed to process.");
      }
    });

    // Cleanup on unmount
    return () => socket.disconnect();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!url) return;
    setLoading(true);

    try {
      // 1. Queue the Text Analytics Job
      await fetch("http://localhost:5000/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "analyze_text", url }),
      });

      // 2. Queue the Thumbnail Smart-Crop Job simultaneously!
      await fetch("http://localhost:5000/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "generate_thumbnail", url }),
      });

      setUrl("");
      showNotification("✨ Article successfully sent to the background queue!");
    } catch (error) {
      showNotification("❌ Failed to communicate with TaskFlow Backend");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this from the Vault?")) return;
    try {
      await fetch(`http://localhost:5000/jobs/${id}`, { method: 'DELETE' });
      // To improve perceived performance, immediately update local state
      setVaultItems(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      setLoading(false);
    }
  };

  const handleListen = (e, item) => {
    e.stopPropagation();
    if ('speechSynthesis' in window) {
      if (playingId === item.id) {
        window.speechSynthesis.cancel();
        setPlayingId(null);
        showNotification("⏸️ Audio stopped.");
        return;
      }

      window.speechSynthesis.cancel(); // Stop any currently playing audio
      const text = `Summary: ${item.textData?.automatedSummary} Key topics discussed include: ${item.textData?.topWords?.map(w=>w.word).join(', ')}.`;
      const utterance = new SpeechSynthesisUtterance(text);
      
      utterance.onend = () => setPlayingId(null);
      utterance.onerror = () => setPlayingId(null);

      // Try to find a good English voice
      const voices = window.speechSynthesis.getVoices();
      const bestVoice = voices.find(v => v.lang.includes('en-') && (v.name.includes('Google') || v.name.includes('Samantha'))) || voices[0];
      if (bestVoice) utterance.voice = bestVoice;
      
      utterance.rate = 0.95; // Slightly slower for comprehension
      window.speechSynthesis.speak(utterance);
      setPlayingId(item.id);
      showNotification("🔊 Playing interactive audio summary...");
    } else {
      showNotification("❌ Audio not supported in this browser.");
    }
  };

  // Compute Dynamic Knowledge Stats
  const totalArticles = vaultItems.length;
  const totalWords = vaultItems.reduce((acc, item) => acc + (item.textData?.metrics?.wordCount || 0), 0);
  const totalReadingTime = Math.ceil(totalWords / 200); // 200 wpm
  const allTags = vaultItems.flatMap(item => item.textData?.topWords?.map(w => w.word) || []);
  
  // Find most frequent tag for "Top Domain"
  const tagFrequency = allTags.reduce((acc, tag) => { acc[tag] = (acc[tag] || 0) + 1; return acc; }, {});
  const dominantTag = Object.keys(tagFrequency).sort((a,b) => tagFrequency[b] - tagFrequency[a])[0] || "Diverse";

  const filteredItems = vaultItems.filter(item => {
    const term = searchQuery.toLowerCase();
    const matchesSearch = !term || 
      item.textData?.automatedSummary?.toLowerCase().includes(term) ||
      item.textData?.snippet?.toLowerCase().includes(term);
    
    const matchesTag = !selectedTag || item.textData?.topWords?.some(w => w.word === selectedTag);
    
    return matchesSearch && matchesTag;
  });

  // Lock body scroll when overlay is open!
  useEffect(() => {
    if (selectedArticle) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "auto";
  }, [selectedArticle]);

  return (
    <main className="min-h-screen bg-gray-50 pb-20 relative font-sans">
      
      {/* 📖 GORGEOUS NATIVE READER overlay */}
      {selectedArticle && (
        <div className="fixed inset-0 z-[100] flex justify-center bg-gray-50/90 backdrop-blur-xl overflow-y-auto animate-in fade-in duration-300">
          <div className="w-full max-w-3xl bg-white min-h-screen shadow-2xl relative">
            
            {/* Overlay Header Actions */}
            <div className="sticky top-0 bg-white/80 backdrop-blur-md border-b border-gray-100 flex items-center justify-between px-6 py-4 z-10">
              <button 
                onClick={() => setSelectedArticle(null)}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-6 rounded-full transition"
              >
                ← Back to Vault
              </button>
              
              <div className="flex gap-4">
                <button 
                  onClick={(e) => handleListen(e, selectedArticle)}
                  className="flex items-center gap-2 text-indigo-600 font-bold hover:text-indigo-800 transition"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                  Listen
                </button>
                <a 
                  href={selectedArticle.textData?.url} 
                  target="_blank" rel="noreferrer"
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-6 rounded-full transition shadow-lg flex items-center gap-2"
                >
                  Original Source ↗
                </a>
              </div>
            </div>

            {/* Reading Content */}
            <div className="px-8 py-12 md:px-16 md:py-16">
              
              {/* Dynamic Header Photo */}
              {selectedArticle.thumbnailData?.savedTo && (
                <div className="w-full h-64 md:h-80 rounded-3xl overflow-hidden mb-12 shadow-lg relative bg-gray-100">
                  <img 
                    src={`http://localhost:5000/${selectedArticle.thumbnailData.savedTo}`} 
                    className="w-full h-full object-cover" 
                    alt="Article Header" 
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
                  <div className="absolute bottom-6 left-6 text-white font-bold tracking-widest text-xs uppercase bg-indigo-600/80 px-3 py-1 rounded backdrop-blur-md">
                    {selectedArticle.textData?.metrics?.readingLevel} Reader
                  </div>
                </div>
              )}

              <h1 className="text-3xl md:text-5xl font-black text-gray-900 leading-tight mb-8">
                {selectedArticle.textData?.automatedSummary}
              </h1>

              <div className="flex items-center gap-6 text-gray-400 font-bold uppercase tracking-wider text-xs mb-10 pb-10 border-b border-gray-100">
                <span>⏱ {selectedArticle.textData?.metrics?.readingTime} read</span>
                <span>{selectedArticle.textData?.metrics?.wordCount} words</span>
                <span className={selectedArticle.textData?.metrics?.sentiment?.includes('Positive') ? "text-green-500" : ""}>{selectedArticle.textData?.metrics?.sentiment}</span>
              </div>

              {/* Distraction-Free Typography Body */}
              <div className="prose prose-lg md:prose-xl prose-indigo w-full max-w-none text-gray-800 leading-relaxed font-serif pb-20">
                {selectedArticle.textData?.fullText ? (
                  selectedArticle.textData.fullText.split('\n').filter(p=>p.trim().length>10).map((paragraph, i) => (
                    <p key={i} className="mb-6">{paragraph}</p>
                  ))
                ) : (
                  <p className="text-gray-500 italic">Reading data is still propagating. Please check again shortly or view the original source!</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {notification && (
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white px-6 py-3 rounded-full shadow-2xl z-50 flex items-center gap-2 transition-all">
          {notification}
        </div>
      )}

      <div className="bg-white border-b border-gray-200 shadow-sm py-10 px-6 mb-10 relative overflow-hidden">
        {/* Abstract Background Decoration */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 rounded-full bg-gradient-to-br from-indigo-100 to-purple-50 opacity-50 blur-3xl pointer-events-none"></div>
        
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <h1 className="text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-700 to-purple-700 tracking-tight mb-2">
              📚 Knowledge Vault
            </h1>
            <p className="text-gray-500 text-lg">
              Your personal AI-curated intelligence hub.
            </p>
          </div>

          {/* Dynamic Insights Dashboard */}
          {vaultItems.length > 0 && (
            <div className="flex gap-4 md:gap-8 bg-gray-50 p-4 rounded-2xl border border-gray-100 shadow-inner">
              <div className="text-center">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Items</p>
                <p className="text-2xl font-black text-gray-800">{totalArticles}</p>
              </div>
              <div className="w-px bg-gray-200"></div>
              <div className="text-center">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Time Saved</p>
                <p className="text-2xl font-black text-indigo-600">{totalReadingTime}<span className="text-sm font-semibold ml-1">min</span></p>
              </div>
              <div className="w-px bg-gray-200"></div>
              <div className="text-center">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Top Focus</p>
                <p className="text-lg font-black text-purple-600 mt-1 capitalize truncate max-w-[100px]">#{dominantTag}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6">
        <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl border shadow-sm mb-12 transform transition hover:shadow-md">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            Save a new article link
          </label>
          <div className="flex gap-4">
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://wikipedia.org/wiki/..."
              className="flex-1 px-4 py-3 bg-gray-50 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-gray-800 transition shadow-inner"
            />
            <button
              type="submit"
              disabled={loading}
              className={`px-8 py-3 rounded-xl font-bold text-white transition shadow-sm
                ${loading ? "bg-indigo-300 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700 hover:-translate-y-0.5"}`}
            >
              {loading ? "Queueing..." : "Save to Vault"}
            </button>
          </div>
        </form>

        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <h2 className="text-2xl font-bold text-gray-800">Your Reading List</h2>
          
          {vaultItems.length > 0 && (
            <div className="flex items-center gap-3 w-full md:w-auto">
              <input 
                type="text" 
                placeholder="🔍 Search articles..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full md:w-64 px-4 py-2 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition shadow-sm text-gray-800"
              />
              {selectedTag && (
                <div className="bg-indigo-100 text-indigo-800 px-3 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 whitespace-nowrap">
                  #{selectedTag}
                  <button onClick={() => setSelectedTag(null)} className="hover:text-red-500 bg-indigo-200 rounded-full w-5 h-5 flex items-center justify-center">×</button>
                </div>
              )}
            </div>
          )}
        </div>

        {vaultItems.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300">
            <p className="text-gray-500">
              Your vault is empty. Save a link above to trigger TaskFlow!
            </p>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-2xl border border-dashed border-gray-300">
            <p className="text-gray-500">
              No articles match your search or filter.
            </p>
            <button onClick={() => {setSearchQuery(""); setSelectedTag(null)}} className="mt-4 text-indigo-600 font-bold hover:underline">Clear filters</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filteredItems.map((item) => (
              <div 
                key={item.id} 
                className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100 hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col group relative"
                onClick={() => setSelectedArticle(item)}
              >
                {/* Glow ring on hover */}
                <div className="absolute -inset-0.5 bg-gradient-to-r from-pink-600 to-purple-600 rounded-2xl opacity-0 group-hover:opacity-20 blur transition duration-500 z-[-1]"></div>
                
                {/* Dynamically Styled Cover Photo using the exact Dominant Color extracted by Sharp! */}
                <div 
                  className="h-40 w-full relative overflow-hidden flex items-center justify-center transition"
                  style={{ backgroundColor: item.thumbnailData?.dominantColor || "#f3f4f6" }}
                >
                  {item.thumbnailData?.savedTo ? (
                    <img 
                      src={`http://localhost:5000/${item.thumbnailData.savedTo}`} 
                      onError={(e) => { e.target.src = item.thumbnailData.blurPlaceholder; }}
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition duration-500 group-hover:scale-105"
                      alt="Thumbnail cover"
                    />
                  ) : item.thumbnailData?.blurPlaceholder ? (
                    <img 
                      src={item.thumbnailData.blurPlaceholder} 
                      className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition duration-500 group-hover:scale-105"
                      alt="Thumbnail cover"
                    />
                  ) : (
                    <span className="text-4xl">📄</span>
                  )}
                  {/* Reading Level Badge overlaying the image */}
                  <span className="absolute top-3 right-3 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded font-semibold tracking-wide backdrop-blur-sm">
                    {item.textData?.metrics?.readingLevel || "Article"}
                  </span>
                </div>

                <div className="px-6 py-5 flex-1 flex flex-col relative group/content">
                  
                  {/* Floating Action Button for TTS Mini-Podcast */}
                  <button 
                    onClick={(e) => handleListen(e, item)}
                    className={`absolute -top-6 right-6 text-white p-3 rounded-full shadow-lg transition-all duration-300 hover:scale-110 hover:shadow-xl flex items-center justify-center focus:outline-none 
                      ${playingId === item.id ? 'bg-red-500 opacity-100 translate-y-0 scale-110 animate-pulse' : 'bg-gradient-to-r from-purple-500 to-indigo-500 opacity-0 translate-y-2 group-hover/content:opacity-100 group-hover/content:translate-y-0'}
                    `}
                    title={playingId === item.id ? "Stop Audio" : "Listen to AI Summary"}
                  >
                    {playingId === item.id ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd"></path></svg>
                    ) : (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd"></path></svg>
                    )}
                  </button>

                  <div className="flex items-center justify-between mb-2 text-xs font-bold text-gray-500 uppercase">
                    <span>{item.created}</span>
                    <span className="flex items-center gap-1">⏱ {item.textData?.metrics?.readingTime}</span>
                  </div>

                  <h3 className="text-lg font-bold text-gray-900 mb-3 leading-snug group-hover:text-indigo-600 transition">
                    {item.textData?.automatedSummary || "Processing Document..."}
                  </h3>

                  <p className="text-gray-600 text-sm line-clamp-3 leading-relaxed mb-4 flex-1">
                    {item.textData?.snippet}
                  </p>
                  
                  {/* Tags */}
                  <div className="flex flex-wrap gap-2 mt-auto pt-4 border-t border-gray-100">
                    {item.textData?.topWords?.slice(0,3).map((w, i) => (
                      <button 
                        key={i} 
                        onClick={(e) => { e.stopPropagation(); setSelectedTag(w.word); }}
                        className="text-xs font-medium bg-gray-100 text-gray-600 px-2 py-1 rounded-md hover:bg-indigo-100 hover:text-indigo-700 transition"
                      >
                        #{w.word}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footer Metrics */}
                <div className="bg-gray-50 px-6 py-3 border-t text-xs text-gray-500 flex justify-between items-center font-medium">
                  <span className={item.textData?.metrics?.sentiment?.includes('Positive') ? "text-green-600" : ""}>
                    {item.textData?.metrics?.sentiment}
                  </span>
                  <div className="flex items-center gap-4">
                    <span>{item.textData?.metrics?.lexicalDensity} Density</span>
                    <button 
                      onClick={(e) => handleDelete(e, item.id)}
                      className="text-red-500 hover:text-red-700 font-bold transition flex items-center gap-1"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
