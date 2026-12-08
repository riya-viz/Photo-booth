import Room from '@/components/Room';

export default async function RoomPage({ params }) {
  const { id } = await params;
  return <Room code={String(id).toUpperCase()} />;
}
