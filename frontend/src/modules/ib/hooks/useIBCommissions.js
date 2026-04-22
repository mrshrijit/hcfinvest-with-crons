import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';

export const useIBCommissions = (params = {}) => {
    return useQuery({
        queryKey: ['my-ib-commissions', params],
        queryFn: () => ibApi.getMyCommissions(params),
        // Keep previous data for smooth pagination transitions
        placeholderData: (previousData) => previousData
    });
};
