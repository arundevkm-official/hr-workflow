import type { ReactNode } from 'react';
import {
  WorkflowRuntimeContext,
  type WorkflowRuntimeContextValue,
} from './workflowRuntimeStore';

export function WorkflowRuntimeProvider({
  value,
  children,
}: {
  value: WorkflowRuntimeContextValue;
  children: ReactNode;
}) {
  return (
    <WorkflowRuntimeContext.Provider value={value}>
      {children}
    </WorkflowRuntimeContext.Provider>
  );
}
