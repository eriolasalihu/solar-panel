import { Navigate, useParams } from 'react-router-dom';
import { projectPath } from './paths';

/** The old engineer project page (`/engineer/projects/:id`): the one project page now. */
const ToProject = () => {
  const { id } = useParams();
  return <Navigate to={projectPath(Number(id))} replace />;
};

export default ToProject;
