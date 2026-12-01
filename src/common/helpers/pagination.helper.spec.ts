import { paginateQuery } from './pagination.helper';
import { PaginationDto } from '../dto/pagination.dto';

describe('paginateQuery', () => {
  const createMockQueryBuilder = (items: any[], total: number) => {
    const qb: any = {
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([items, total]),
    };
    return qb;
  };

  it('debe paginar correctamente con valores por defecto', async () => {
    const qb = createMockQueryBuilder([{ id: 1 }, { id: 2 }], 25);
    const dto = new PaginationDto();

    const result = await paginateQuery(qb, dto);

    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(10);
    expect(result).toEqual({
      data: [{ id: 1 }, { id: 2 }],
      total: 25,
      page: 1,
      limit: 10,
      totalPages: 3,
      hasNextPage: true,
      hasPrevPage: false,
    });
  });

  it('debe calcular skip y flags correctamente en una página intermedia', async () => {
    const qb = createMockQueryBuilder([{ id: 11 }], 25);
    const dto = Object.assign(new PaginationDto(), { page: 2, limit: 10 });

    const result = await paginateQuery(qb, dto);

    expect(qb.skip).toHaveBeenCalledWith(10);
    expect(qb.take).toHaveBeenCalledWith(10);
    expect(result.hasNextPage).toBe(true);
    expect(result.hasPrevPage).toBe(true);
    expect(result.totalPages).toBe(3);
  });

  it('debe limitar el parámetro limit al máximo de 100 y page mínimo a 1', async () => {
    const qb = createMockQueryBuilder([], 0);
    const dto = Object.assign(new PaginationDto(), { page: -3, limit: 500 });

    const result = await paginateQuery(qb, dto);

    expect(qb.skip).toHaveBeenCalledWith(0);
    expect(qb.take).toHaveBeenCalledWith(100);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(100);
    expect(result.totalPages).toBe(1);
    expect(result.hasNextPage).toBe(false);
    expect(result.hasPrevPage).toBe(false);
  });
});
