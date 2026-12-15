// A server component. It writes the first screen on the server and hands it to the stage.
import { home } from '../lib/screens';
import Stage from './stage';

export default function Page() {
  return <Stage first={home()} />;
}
