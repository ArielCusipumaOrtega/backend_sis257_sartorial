import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { Usuario } from './entities/usuario.entity';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { UpdateUsuarioDto } from './dto/update-usuario.dto';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarioRepository: Repository<Usuario>,
  ) {}

  async create(createUsuarioDto: CreateUsuarioDto) {
    const usuarioNorm = createUsuarioDto.usuario.trim().toLowerCase();
    const correoNorm = createUsuarioDto.correo.trim().toLowerCase();

    const existing = await this.usuarioRepository
      .createQueryBuilder('u')
      .where('LOWER(u.usuario) = LOWER(:usuario) OR LOWER(u.correo) = LOWER(:correo)', {
        usuario: usuarioNorm,
        correo: correoNorm,
      })
      .getOne();
    if (existing) {
      if (existing.usuario.toLowerCase() === usuarioNorm) {
        throw new BadRequestException(`El nombre de usuario "@${usuarioNorm}" ya está registrado`);
      }
      throw new BadRequestException(`El correo "${correoNorm}" ya está registrado`);
    }

    const hashedPassword = await bcrypt.hash(createUsuarioDto.password, 10);
    const usuario = this.usuarioRepository.create({
      ...createUsuarioDto,
      nombre: createUsuarioDto.nombre.trim(),
      apellido: createUsuarioDto.apellido.trim(),
      usuario: usuarioNorm,
      correo: correoNorm,
      password: hashedPassword,
    });
    const saved = await this.usuarioRepository.save(usuario);
    const { password: _, ...safeUser } = saved;
    return safeUser;
  }

  findAll(conInactivos: boolean = false) {
    return this.usuarioRepository.find({
      relations: ['rol'],
      select: ['id', 'nombre', 'apellido', 'correo', 'usuario', 'estado', 'fechaCreacion', 'rolId'],
      withDeleted: conInactivos,
    });
  }

  async findOne(id: number) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id },
      relations: ['rol'],
    });
    if (!usuario) throw new NotFoundException(`Usuario con ID ${id} no encontrado`);
    return usuario;
  }

  async update(id: number, updateUsuarioDto: UpdateUsuarioDto) {
    const usuario = await this.findOne(id);
    const { currentPassword, ...data } = updateUsuarioDto;

    if (data.correo !== undefined) {
      const correoNorm = data.correo.trim().toLowerCase();
      const duplicadoCorreo = await this.usuarioRepository
        .createQueryBuilder('u')
        .where('LOWER(u.correo) = LOWER(:correo)', { correo: correoNorm })
        .andWhere('u.id != :id', { id })
        .getOne();
      if (duplicadoCorreo) {
        throw new BadRequestException(`El correo "${correoNorm}" ya está registrado por otro usuario`);
      }
      data.correo = correoNorm;
    }

    if (data.usuario !== undefined) {
      const usuarioNorm = data.usuario.trim().toLowerCase();
      const duplicadoUsuario = await this.usuarioRepository
        .createQueryBuilder('u')
        .where('LOWER(u.usuario) = LOWER(:usuario)', { usuario: usuarioNorm })
        .andWhere('u.id != :id', { id })
        .getOne();
      if (duplicadoUsuario) {
        throw new BadRequestException(`El nombre de usuario "@${usuarioNorm}" ya está registrado`);
      }
      data.usuario = usuarioNorm;
    }

    if (data.password) {
      if (!currentPassword) {
        throw new BadRequestException('Debe ingresar la contraseña actual para cambiar la contraseña');
      }
      const passwordValida = await bcrypt.compare(currentPassword, usuario.password);
      if (!passwordValida) {
        throw new BadRequestException('La contraseña actual es incorrecta');
      }
      if (data.password === currentPassword) {
        throw new BadRequestException('La nueva contraseña debe ser diferente a la contraseña actual');
      }
      data.password = await bcrypt.hash(data.password, 10);
    } else {
      delete data.password;
    }

    Object.assign(usuario, data);
    const saved = await this.usuarioRepository.save(usuario);
    const { password: _, ...safeUser } = saved;
    return safeUser;
  }

  async remove(id: number) {
    const usuario = await this.findOne(id);
    usuario.estado = false;
    await this.usuarioRepository.save(usuario);
    return this.usuarioRepository.softRemove(usuario);
  }

  async restore(id: number) {
    const usuario = await this.usuarioRepository.findOne({
      where: { id },
      withDeleted: true,
    });
    if (!usuario) throw new NotFoundException(`Usuario con ID ${id} no encontrado`);
    await this.usuarioRepository.restore(id);
    usuario.estado = true;
    return this.usuarioRepository.save(usuario);
  }
}
