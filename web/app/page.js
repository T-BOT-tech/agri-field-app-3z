'use client';

import { useEffect, useState } from 'react';

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchTemplates = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8787';
        const response = await fetch(`${apiUrl}/api/v1/templates`);
        if (!response.ok) throw new Error(`API error: ${response.status}`);
        const data = await response.json();
        setTemplates(data);
      } catch (err) {
        console.error('Failed to fetch templates:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchTemplates();
  }, []);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Agri Field Dashboard</h1>
        <div className="bg-red-50 p-4 rounded border border-red-200">
          <p className="text-red-700">Error: {error}</p>
          <p className="text-red-600 text-sm mt-2">
            API URL: {process.env.NEXT_PUBLIC_API_URL || 'Not configured'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">Agri Field Dashboard</h1>
      
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <p className="text-lg text-gray-600">Loading templates...</p>
        </div>
      ) : (
        <div>
          <p className="text-gray-700 mb-6">
            {templates.length} survey templates available
          </p>
          <div className="grid gap-4">
            {templates.map((template) => (
              <div key={template.template_id} className="bg-white p-6 rounded shadow">
                <h2 className="text-xl font-semibold text-gray-900">{template.name}</h2>
                <p className="text-gray-600 text-sm">v{template.version}</p>
                <a
                  href={`/surveys/${template.template_id}`}
                  className="mt-4 inline-block px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                >
                  Start Survey
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
