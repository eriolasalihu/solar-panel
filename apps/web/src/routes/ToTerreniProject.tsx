import { Navigate, useParams } from 'react-router-dom';
import { TERRENI_PATHS, terreniProjectPath } from '@/features/terreni/routes';

/** The old field page of a project (`/engineer/field/:projectId`): its Terreni page now. */
const ToTerreniProject = () => {
  const { projectId } = useParams();
  const id = Number(projectId);
  return (
    <Navigate
      to={
        Number.isInteger(id) && id > 0
          ? terreniProjectPath(id)
          : TERRENI_PATHS.LIST
      }
      replace
    />
  );
};

export default ToTerreniProject;
