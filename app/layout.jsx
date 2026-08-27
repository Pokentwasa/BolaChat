import "./globals.css";

export const metadata = {
  title: "BolaBet Chat — Conversational Sportsbook",
  description: "Your BolaBet. Now in conversation.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
