// AnnualReportService — acesso ao endpoint de relatório anual.
import type { AnnualReport } from '@/types/annual_report';
import type { ApiResponse }  from '@/types';
import apiClient from './api';

class AnnualReportService {
  // Busca o relatório consolidado de um ano.
  // Se year não for informado, o backend usa o ano atual.
  async getAnnualReport(year?: number): Promise<AnnualReport> {
    const response = await apiClient.get<ApiResponse<AnnualReport>>(
      '/analytics/annual',
      { params: year ? { year } : undefined }
    );
    if (!response.data.data) throw new Error('Relatório anual indisponível');
    return response.data.data;
  }
}

export const annualReportService = new AnnualReportService();
