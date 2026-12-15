import { ViewTransition } from 'react';
import Link from 'next/link';
import 'semantic-morph/transitions.css'; // the animation for each transition intent
import './globals.css';

export const metadata = {
  title: 'semantic-morph with Next.js',
  description: 'Screens written as data on the server, morphed in the browser with semantic-morph-react.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <nav className="nav">
          <Link href="/">Orders</Link>
          <Link href="/about">About this example</Link>
        </nav>
        {/* React's own view transition for moving between routes. The stage starts its own for screen changes. */}
        <ViewTransition>{children}</ViewTransition>
      </body>
    </html>
  );
}
