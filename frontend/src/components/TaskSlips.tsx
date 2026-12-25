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
    <ul className={`grid gap-5 ${tasks.length > 1 ? 'sm:grid-cols-2' : ''} ${tasks.length === 3 ? 'xl:grid-cols-3' : ''}`}>
      {tasks.map((task) => (
        <li key={task.href} className="flex flex-col [&>*]:flex-1 [&>*]:flex [&>*]:flex-col">
          <Slip paper={task.paper} className="flex-1 flex flex-col">
            <div className="flex-1 flex items-start gap-4">
              {task.count && <p className="display text-5xl leading-[0.95] tabular-nums" aria-hidden="true">{task.count}</p>}
              <div className="min-w-0">
                <p className="text-[17px] font-bold leading-6 text-balance">
                  {task.count && <span className="sr-only">{task.count} </span>}{task.title}
                </p>
                <p className="text-sm text-muted mt-1 text-pretty">{task.text}</p>
              </div>
            </div>
            <div className="mt-4">
              {preview
                ? <span className="inline-flex items-center h-9 px-3.5 rounded-lg bg-brand text-on-brand text-sm font-medium">{task.action}</span>
                : <ButtonLink href={task.href} variant="primary">{task.action}</ButtonLink>}
            </div>
          </Slip>
        </li>
      ))}
    </ul>
  );
}
