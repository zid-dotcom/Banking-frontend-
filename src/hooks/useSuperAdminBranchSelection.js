import { useEffect, useState } from 'react';
import { getOffices } from '../services/superadminApiService';

export default function useSuperAdminBranchSelection() {
  const [branches, setBranches] = useState([]);
  const [branchCode, setBranchCode] = useState('');
  const [branchLoading, setBranchLoading] = useState(true);
  const [branchError, setBranchError] = useState('');

  useEffect(() => {
    let active = true;
    getOffices({ office_type: 'branch' })
      .then((offices) => {
        if (!active) return;
        const sortedBranches = (Array.isArray(offices) ? offices : [])
          .filter((office) => office?.code)
          .sort((first, second) => String(first.name || '').localeCompare(String(second.name || '')));
        setBranches(sortedBranches);
        setBranchCode((current) => current || sortedBranches[0]?.code || '');
      })
      .catch((requestError) => {
        if (active) setBranchError(requestError.message || 'Unable to load branch offices.');
      })
      .finally(() => {
        if (active) setBranchLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return {
    branches,
    branchCode,
    setBranchCode,
    branchLoading,
    branchError,
  };
}
