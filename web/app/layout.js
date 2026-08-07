import './globals.css';

export const metadata = {
  title: 'Agri Field Dashboard',
  description: 'Offline-first agricultural field survey platform',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
