import { TestUser, unique } from './test-app.js';

/** Keys match the route parameter names, so any route can be filled in. */
export interface WorkspaceFixture {
  workspaceId: string;
  userId: string;
  teamId: string;
  projectId: string;
  taskId: string;
  predecessorId: string;
  commentId: string;
  decisionId: string;
  articleId: string;
  invitationId: string;
}

/** A workspace containing one of everything. */
export async function createWorkspaceFixture(
  owner: TestUser,
  member: TestUser,
): Promise<WorkspaceFixture> {
  const workspaceId = await owner.createWorkspace();
  const base = `/workspaces/${workspaceId}`;
  await owner.addMember(workspaceId, member);

  const create = async (path: string, body: object, key?: string) => {
    const created = await owner.must<Record<string, unknown>>(
      'POST',
      path,
      body,
    );

    return ((key ? created[key] : created) as { id: string }).id;
  };

  const teamId = await create(`${base}/teams`, { name: 'Core' }, 'team');
  await owner.must('POST', `${base}/teams/${teamId}/members`, {
    userId: member.id,
  });

  const projectId = await create(
    `${base}/projects`,
    { name: 'App' },
    'project',
  );
  const tasks = `${base}/projects/${projectId}/tasks`;
  const predecessorId = await create(tasks, { title: 'First' }, 'task');
  const taskId = await create(
    tasks,
    { title: 'Second', assigneeId: member.id },
    'task',
  );
  await owner.must('POST', `${tasks}/${taskId}/dependencies`, {
    predecessorId,
  });

  return {
    workspaceId,
    userId: member.id,
    teamId,
    projectId,
    taskId,
    predecessorId,
    commentId: await create(
      `/tasks/${taskId}/comments`,
      { content: 'Hello' },
      'comment',
    ),
    decisionId: await create(`${base}/decisions`, {
      title: 'Use PostgreSQL',
      description: 'We need relations',
    }),
    articleId: await create(`${base}/knowledge`, {
      title: 'Setup',
      content: 'Install and run',
    }),
    invitationId: await create(
      `${base}/invitations`,
      { email: `pending-${unique()}@example.com` },
      'invitation',
    ),
  };
}
