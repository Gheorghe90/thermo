import { match, usePath } from '@/lib/router';
import { useSession } from '@/lib/session';
import { Shell } from '@/components/Shell';
import Login from '@/pages/Login';
import Home from '@/pages/Home';
import Room from '@/pages/Room';
import History from '@/pages/History';
import Alerts from '@/pages/Alerts';
import Settings from '@/pages/Settings';
import Controller from '@/pages/Controller';
import Devices from '@/pages/Devices';

export default function App() {
  const { session } = useSession();
  const path = usePath();

  if (!session) return <Login />;

  const room = match('/room/:id', path);
  const page = room ? <Room id={room.id} />
    : path.startsWith('/history') ? <History />
    : path.startsWith('/alerts') ? <Alerts />
    : path.startsWith('/settings') ? <Settings />
    : path.startsWith('/controller') ? <Controller />
    : path.startsWith('/devices') ? <Devices />
    : <Home />;

  return <Shell>{page}</Shell>;
}
