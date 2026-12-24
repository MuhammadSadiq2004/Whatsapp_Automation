import Slip, { type Paper } from './Slip';
import { ButtonLink } from './ui';

export interface Task {
  paper: Paper;
  /** Shown large. Leave out when there is nothing to count. */
  count?: string;
  title: string;
  text: string;
  action: string;
  href: string;
}

/** What is waiting for the shop owner, one slip each. Also used, without links, in the home page preview. */
export default function TaskSlips({ tasks, preview }: { tasks: Task[]; preview?: boolean }) {
  return (
    <ul className={`grid gap-6 ${tasks.length > 1 ? 'sm:grid-cols-2' : ''}`}>
      {tasks.map((task) => (
        <li key={task.href} className="flex flex-col [&>*]:flex-1 [&>*]:flex [&>*]:flex-col">
          <Slip paper={task.paper} className="flex-1 flex flex-col">
            <div className="flex-1 flex items-start gap-4">
              {task.count && <p className="display text-6xl leading-[0.9] tabular-nums" aria-hidden="true">{task.count}</p>}
              <div className="min-w-0">
                <p className="text-lg lg:text-xl font-bold leading-6 lg:leading-7 text-balance">
                  {task.count && <span className="sr-only">{task.count} </span>}{task.title}
                </p>
                <p className="text-[15px] leading-6 text-muted mt-1 text-pretty">{task.text}</p>
              </div>
            </div>
            <div className="mt-4">
              {preview
                ? <span className="inline-flex items-center h-10 px-4 rounded-lg bg-brand text-on-brand text-[15px] font-medium">{task.action}</span>
                : <ButtonLink href={task.href} variant="primary">{task.action}</ButtonLink>}
            </div>
          </Slip>
        </li>
      ))}
    </ul>
  );
}
