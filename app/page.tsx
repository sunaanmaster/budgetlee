export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded-lg shadow-md text-center max-w-md">
        <h1 className="text-2xl font-bold text-gray-800 mb-4">
          WhatsApp Expense Tracker
        </h1>
        <p className="text-gray-600 mb-4">
          Your WhatsApp expense tracking bot is running!
        </p>
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded">
          <strong>API Status:</strong> Ready to receive webhooks at <code>/api/webhook</code>
        </div>
        <div className="mt-4 text-sm text-gray-500">
          <p>Configure your WhatsApp webhook URL to point to:</p>
          <code className="bg-gray-100 px-2 py-1 rounded">
            https://your-domain.com/api/webhook
          </code>
        </div>
      </div>
    </div>
  );
}