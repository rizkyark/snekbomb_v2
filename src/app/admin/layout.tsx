export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // The app-level layout owns the document shell and sets lang="id".
  // Nested layouts must not render a second <html>/<body> pair.
  return children;
}
