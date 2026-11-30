import { router } from "./router.ts";
import type { ServiceContext } from "./context.ts";

/** Translate the original socket protocol for clients already running during a daemon upgrade. */
export async function legacyRequest(req: Request, context: (project: string) => ServiceContext) {
  const { action, args, project } = await req.json();
  const caller = router.createCaller(context(project));
  switch (action) {
    case "status":
      return caller.daemon.status();
    case "stop":
      return caller.daemon.stop();
    case "list_projects":
      return caller.projects.list();
    case "project_feed_get":
      return caller.feedItems.latest(args);
    case "project_feed_post":
      return caller.feedItems.create(args);
    case "reload":
      return caller.schedules.reload();
    case "set_schedule":
      return caller.schedules.set(args);
    case "wake":
      return caller.wakeups.schedule(args);
    case "list":
      return caller.wakeups.list();
    case "missed":
      return caller.wakeups.missed();
    case "ack":
      return caller.wakeups.acknowledge(args);
    case "cancel":
      return caller.wakeups.cancel(args);
    default:
      throw new Error("Unknown daemon request.");
  }
}
