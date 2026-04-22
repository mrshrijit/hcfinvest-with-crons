import { useQuery } from '@tanstack/react-query';
import { ibApi } from '../api/ibApi';

export const useIBStats = () => {
    return useQuery({
        queryKey: ['my-ib-stats'],
        queryFn: ibApi.getMyStats,
        select: (data) => data.data
    });
};
