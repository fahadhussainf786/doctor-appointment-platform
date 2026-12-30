// Layout wraps every page, like a frame around a picture.
import "./globals.css"; // Load our simple styles.
import type { ReactNode } from "react"; // Type for page content inside layout.

export default function RootLayout({ children }: { children: ReactNode }) { // Layout function, children = page.
  return ( // Start showing HTML.
    <html lang="en"> {/* Page language is English. */}
      <body>{children}</body> {/* Show the page inside body. */}
    </html> // End of HTML.
  ); // End of return.
} // End of layout function.
