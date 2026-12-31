import Desk from '../../components/Desk';
import { normalizedCode } from '@/lib/protocol';
export const metadata = {
  robots: { index: false, follow: false },
  title: 'Join a book swap — ShelfKnot',
};
export default async function Room({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Desk code={normalizedCode(code) || 'invalid'} />;
}
