import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import Button from '../components/shared/Button.jsx';
import Notice from '../components/shared/Notice.jsx';
import Conversation from '../components/employee/Conversation.jsx';
import EmployeePanel from '../components/employee/EmployeePanel.jsx';
import { buildDemoScenarios } from '../data/copilotPrompts.js';
import { askCopilot, getEmployee, listEmployees } from '../services/api.js';

const EMPTY_THREAD = { conversationId: null, messages: [] };
let lastMessageId = 0;
const nextId = () => (lastMessageId += 1);

export default function EmployeeView() {
  const [employees, setEmployees] = useState([]);
  const [listError, setListError] = useState(null);
  const [employeeId, setEmployeeId] = useState('');
  const [profiles, setProfiles] = useState({}); // employeeId -> { data, error }
  const [threads, setThreads] = useState({}); // employeeId -> thread, never shared
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const inFlight = useRef(false);
  const composerRef = useRef(null);
  const scenarios = useMemo(buildDemoScenarios, []);

  const loadProfile = useCallback(async (id) => {
    try {
      const data = await getEmployee(id);
      setProfiles((all) => ({ ...all, [id]: { data, error: null } }));
    } catch (error) {
      // Keep the last known details, marked as possibly out of date.
      setProfiles((all) => ({ ...all, [id]: { data: all[id]?.data ?? null, error } }));
    }
  }, []);

  const loadEmployees = useCallback(async () => {
    setListError(null);
    try {
      const list = await listEmployees();
      setEmployees(list);
      if (list.length) setEmployeeId((current) => current || list[0].employeeId);
    } catch (error) {
      setListError(error);
    }
  }, []);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees]);
  useEffect(() => {
    if (employeeId) loadProfile(employeeId);
  }, [employeeId, loadProfile]);

  const updateThread = (id, change) => setThreads((all) => ({ ...all, [id]: change(all[id] ?? EMPTY_THREAD) }));

  function write(text) {
    setDraft(text);
    composerRef.current?.focus();
  }

  function selectEmployee(id) {
    setEmployeeId(id);
    setDraft('');
  }

  async function send(text, replacing = []) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setDraft('');
    const id = employeeId;
    const { conversationId } = threads[id] ?? EMPTY_THREAD;
    updateThread(id, (thread) => ({
      ...thread,
      messages: [
        ...thread.messages.filter((message) => !replacing.includes(message.id)),
        { id: nextId(), role: 'employee', text },
      ],
    }));

    let reply;
    try {
      const body = await askCopilot({ employeeId: id, message: text, ...(conversationId && { conversationId }) });
      reply = { body };
    } catch (error) {
      reply = { error };
    }
    updateThread(id, (thread) => ({
      conversationId: reply.body?.conversationId ?? thread.conversationId,
      messages: [...thread.messages, { id: nextId(), role: 'copilot', question: text, ...reply }],
    }));
    inFlight.current = false;
    setPending(false);
    // After every reply, including a failed one: leave may have been recorded.
    loadProfile(id);
  }

  function retry(failedMessage) {
    const { messages } = threads[employeeId];
    const position = messages.indexOf(failedMessage);
    send(failedMessage.question, [messages[position - 1].id, failedMessage.id]);
  }

  if (!employees.length) {
    return (
      <>
        <h1 className="mb-4 text-[1.75rem]">Employee copilot</h1>
        {listError ? (
          <Notice
            role="alert"
            tone="bad"
            title="Employees did not load"
            actions={
              <Button variant="secondary" icon={RefreshCw} onClick={loadEmployees}>
                Load employees again
              </Button>
            }
          >
            {listError.message}
          </Notice>
        ) : (
          <p role="status" className="text-muted">
            Loading employees. If this stays empty, run the seed command.
          </p>
        )}
      </>
    );
  }

  const employee = employees.find((item) => item.employeeId === employeeId);
  const profile = profiles[employeeId];
  const isKnown = (id) => employees.some((item) => item.employeeId === id);

  return (
    <div className="grid gap-8 lg:h-[calc(100dvh-10.25rem)] lg:min-h-[34rem] lg:grid-cols-[17rem_1fr] lg:gap-12">
      <aside aria-label="Employee details" className="relative space-y-6 lg:overflow-y-auto lg:pr-1 lg:pb-2">
        <h1 className="text-[1.75rem]">Employee copilot</h1>
        <EmployeePanel
          employees={employees}
          employeeId={employeeId}
          onSelect={selectEmployee}
          profile={profile?.data}
          profileError={profile?.error}
          onReload={() => loadProfile(employeeId)}
          pending={pending}
        />
        <section aria-labelledby="scenarios" className="border-t border-line pt-5">
          <h2 id="scenarios" className="text-base">
            Demonstration requests
          </h2>
          <p className="text-sm text-muted">These pick the employee and fill in the message. You send it.</p>
          <ul className="mt-2 space-y-1.5">
            {scenarios.map((scenario) => (
              <li key={scenario.label}>
                <Button
                  variant="secondary"
                  className="w-full justify-start text-left"
                  disabled={pending || !isKnown(scenario.employeeId)}
                  onClick={() => {
                    selectEmployee(scenario.employeeId);
                    write(scenario.message);
                  }}
                >
                  {scenario.label}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </aside>

      <Conversation
        key={employeeId}
        employeeName={employee.name}
        thread={threads[employeeId] ?? EMPTY_THREAD}
        draft={draft}
        onDraftChange={write}
        onSend={send}
        onRetry={retry}
        onReset={() => updateThread(employeeId, () => EMPTY_THREAD)}
        onReload={() => loadProfile(employeeId)}
        pending={pending}
        composerRef={composerRef}
      />
    </div>
  );
}
