/**
 * Banker's Algorithm Logic
 */

export const calculateNeed = (max, allocation) => {
  return max.map((row, i) => row.map((val, j) => val - allocation[i][j]));
};

/**
 * Safety Algorithm
 * Checks if the current state is safe and returns the steps taken.
 */
export const runBankersAlgorithm = (allocation, max, available) => {
  const n = allocation.length; // Number of processes
  const m = available.length; // Number of resource types
  const need = calculateNeed(max, allocation);
  
  const steps = [];
  const work = [...available];
  const finish = Array(n).fill(false);
  const safeSequence = [];
  
  // Initial state step
  steps.push({
    type: 'INITIAL',
    work: [...work],
    finish: [...finish],
    safeSequence: [],
    explanation: 'Starting Banker\'s Algorithm safety check. Initialize Work = Available and Finish = false for all processes.',
    currentProcess: null,
    isSafeState: null
  });

  let count = 0;
  while (count < n) {
    let found = false;
    for (let p = 0; p < n; p++) {
      if (!finish[p]) {
        // Check if all needs can be satisfied
        let canProceed = true;
        for (let j = 0; j < m; j++) {
          if (need[p][j] > work[j]) {
            canProceed = false;
            break;
          }
        }

        if (canProceed) {
          // Process p can be executed
          steps.push({
            type: 'CHECK_SUCCESS',
            processIndex: p,
            work: [...work],
            finish: [...finish],
            safeSequence: [...safeSequence],
            explanation: `Process P${p}'s Need (${need[p].join(', ')}) \u2264 Available (${work.join(', ')}). P${p} can be satisfied.`,
            currentProcess: p,
            isSafeState: null
          });

          // Simulate execution and resource release
          for (let j = 0; j < m; j++) {
            work[j] += allocation[p][j];
          }
          finish[p] = true;
          safeSequence.push(`P${p}`);
          count++;
          found = true;

          steps.push({
            type: 'EXECUTE',
            processIndex: p,
            work: [...work],
            finish: [...finish],
            safeSequence: [...safeSequence],
            explanation: `P${p} has finished and released its resources. New Available: (${work.join(', ')}). Added P${p} to Safe Sequence.`,
            currentProcess: p,
            isSafeState: null
          });
        } else {
          // Cannot proceed with this process yet
          steps.push({
            type: 'CHECK_FAILED',
            processIndex: p,
            work: [...work],
            finish: [...finish],
            safeSequence: [...safeSequence],
            explanation: `Process P${p}'s Need (${need[p].join(', ')}) > Available (${work.join(', ')}). P${p} must wait.`,
            currentProcess: p,
            isSafeState: null
          });
        }
      }
    }

    if (!found) {
      // System is in unsafe state
      steps.push({
        type: 'UNSAFE',
        work: [...work],
        finish: [...finish],
        safeSequence: [...safeSequence],
        explanation: 'System is in an UNSAFE state. No further process can be satisfied with current Available resources. Deadlock detected or imminent.',
        currentProcess: null,
        isSafeState: false
      });
      return { isSafe: false, steps };
    }
  }

  // System is in safe state
  steps.push({
    type: 'SAFE',
    work: [...work],
    finish: [...finish],
    safeSequence: [...safeSequence],
    explanation: `System is in a SAFE state. All processes can be satisfied. Final safe sequence: ${safeSequence.join(' \u2192 ')}`,
    currentProcess: null,
    isSafeState: true
  });

  return { isSafe: true, steps, safeSequence };
};

/**
 * Resource-Request Algorithm
 * Determines if a specific request can be granted.
 */
export const requestResources = (processIndex, request, allocation, max, available) => {
  const m = available.length;
  const n = allocation.length;
  const need = calculateNeed(max, allocation);
  
  // 1. Check if request <= need
  for (let j = 0; j < m; j++) {
    if (request[j] > need[processIndex][j]) {
      return { 
        success: false, 
        message: `Error: Process P${processIndex} has exceeded its maximum claim (Request > Need).` 
      };
    }
  }
  
  // 2. Check if request <= available
  for (let j = 0; j < m; j++) {
    if (request[j] > available[j]) {
      return { 
        success: false, 
        message: `Process P${processIndex} must wait, resources are not available.` 
      };
    }
  }
  
  // 3. Pretend to allocate
  const newAvailable = [...available];
  const newAllocation = allocation.map(row => [...row]);
  
  for (let j = 0; j < m; j++) {
    newAvailable[j] -= request[j];
    newAllocation[processIndex][j] += request[j];
  }
  
  // 4. Run safety algorithm on new state
  const safetyResult = runBankersAlgorithm(newAllocation, max, newAvailable);
  
  if (safetyResult.isSafe) {
    return {
      success: true,
      message: `Request granted! The system remains in a safe state.`,
      newAvailable,
      newAllocation,
      safetySteps: safetyResult.steps
    };
  } else {
    return {
      success: false,
      message: `Request denied! Granting this request would lead to an unsafe state.`,
      safetySteps: safetyResult.steps
    };
  }
};

export const generateRandomData = (numProcesses, numResources) => {
  const allocation = [];
  const max = [];
  const totalResources = Array(numResources).fill(0).map(() => Math.floor(Math.random() * 10) + 10);
  
  // Initialize matrices
  for (let i = 0; i < numProcesses; i++) {
    const allocRow = [];
    const maxRow = [];
    for (let j = 0; j < numResources; j++) {
      const maxVal = Math.floor(Math.random() * 8) + 1;
      const allocVal = Math.floor(Math.random() * (maxVal + 1));
      allocRow.push(allocVal);
      maxRow.push(maxVal);
    }
    allocation.push(allocRow);
    max.push(maxRow);
  }
  
  // Calculate current available
  const available = [...totalResources];
  for (let j = 0; j < numResources; j++) {
    for (let i = 0; i < numProcesses; i++) {
      available[j] -= allocation[i][j];
    }
  }
  
  // Ensure available is not negative (if it is, adjust allocation)
  for (let j = 0; j < numResources; j++) {
    if (available[j] < 0) {
      for (let i = 0; i < numProcesses; i++) {
        const reduction = Math.min(allocation[i][j], Math.abs(available[j]));
        allocation[i][j] -= reduction;
        available[j] += reduction;
        if (available[j] >= 0) break;
      }
    }
  }
  
  return { allocation, max, available };
};

export const sampleData = {
  processCount: 5,
  resourceCount: 3,
  allocation: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 2],
    [2, 1, 1],
    [0, 0, 2]
  ],
  max: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 2],
    [2, 2, 2],
    [4, 3, 3]
  ],
  available: [3, 3, 2]
};
