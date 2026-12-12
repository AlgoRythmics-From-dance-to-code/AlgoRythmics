import CoopRoomClient from '../../../components/Coop/CoopRoomClient';

export const metadata = {
  title: 'Co-op Room',
};

export default async function CoopRoomPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <CoopRoomClient code={code} />;
}
